const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');
const database = require('../database');
const { authenticateToken } = require('./auth');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = 'uploads/assignments';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, 
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
            'application/zip',
            'application/x-zip-compressed'
        ];
        
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only PDF, DOC, DOCX, TXT, and ZIP files are allowed.'));
        }
    }
});

router.get('/student', authenticateToken, async (req, res) => {
    try {
        const { id: studentId, userType } = req.user;

        if (userType !== 'student') {
            return res.status(403).json({ error: 'Access denied' });
        }

        const assignments = await database.query(`
            SELECT a.assignment_id, a.title, a.description, a.due_date, a.max_marks,
                   c.course_code, c.title as course_title,
                   s.submitted_at, s.marks, s.feedback, s.status as submission_status,
                   CASE 
                       WHEN s.submitted_at IS NULL AND a.due_date < NOW() THEN 'Overdue'
                       WHEN s.submitted_at IS NULL THEN 'Pending'
                       WHEN s.submitted_at > a.due_date THEN 'Submitted Late'
                       ELSE 'Submitted'
                   END as status_text
            FROM assignments a
            JOIN courses c ON a.course_id = c.course_id
            JOIN enrollments e ON c.course_id = e.course_id AND e.student_id = ?
            LEFT JOIN submissions s ON a.assignment_id = s.assignment_id AND s.student_id = ?
            WHERE e.status = 'enrolled' AND a.status = 'active'
            ORDER BY a.due_date ASC
        `, [studentId, studentId]);

        res.json(assignments);
    } catch (error) {
        console.error('Get student assignments error:', error);
        res.status(500).json({ error: 'Failed to fetch assignments' });
    }
});

router.post('/', authenticateToken, [
    body('courseId').isInt(),
    body('title').notEmpty().trim().escape(),
    body('description').optional().trim(),
    body('dueDate').isISO8601(),
    body('maxMarks').optional().isFloat({ min: 0 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { userType } = req.user;
        
        if (userType !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }

        const { courseId, title, description, dueDate, maxMarks = 100 } = req.body;

        const course = await database.query(
            'SELECT course_id FROM courses WHERE course_id = ?',
            [courseId]
        );

        if (course.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const result = await database.query(
            `INSERT INTO assignments (course_id, title, description, due_date, max_marks)
             VALUES (?, ?, ?, ?, ?)`,
            [courseId, title, description, new Date(dueDate), maxMarks]
        );

        res.status(201).json({
            message: 'Assignment created successfully',
            assignmentId: result.insertId
        });
    } catch (error) {
        console.error('Create assignment error:', error);
        res.status(500).json({ error: 'Failed to create assignment' });
    }
});

router.post('/:id/submit', authenticateToken, upload.single('file'), async (req, res) => {
    try {
        const { id: assignmentId } = req.params;
        const { id: studentId, userType } = req.user;

        if (userType !== 'student') {
            return res.status(403).json({ error: 'Access denied' });
        }

        if (!req.file) {
            return res.status(400).json({ error: 'File is required' });
        }

        const assignment = await database.query(`
            SELECT a.*, c.course_id 
            FROM assignments a
            JOIN courses c ON a.course_id = c.course_id
            JOIN enrollments e ON c.course_id = e.course_id AND e.student_id = ?
            WHERE a.assignment_id = ? AND a.status = 'active'
        `, [studentId, assignmentId]);

        if (assignment.length === 0) {
            return res.status(404).json({ error: 'Assignment not found or access denied' });
        }

        const submissionDate = new Date();
        const dueDate = new Date(assignment[0].due_date);
        const isLate = submissionDate > dueDate;
        const filePath = req.file.path;

        const existingSubmission = await database.query(
            'SELECT submission_id FROM submissions WHERE assignment_id = ? AND student_id = ?',
            [assignmentId, studentId]
        );

        if (existingSubmission.length > 0) {
            await database.query(
                `UPDATE submissions 
                 SET file_path = ?, submitted_at = ?, status = ?
                 WHERE assignment_id = ? AND student_id = ?`,
                [filePath, submissionDate, isLate ? 'late' : 'submitted', assignmentId, studentId]
            );
        } else {
            await database.query(
                `INSERT INTO submissions (assignment_id, student_id, file_path, submitted_at, status)
                 VALUES (?, ?, ?, ?, ?)`,
                [assignmentId, studentId, filePath, submissionDate, isLate ? 'late' : 'submitted']
            );
        }

        res.json({ 
            message: 'Assignment submitted successfully',
            filePath,
            isLate,
            submissionDate: submissionDate.toISOString()
        });
    } catch (error) {
        console.error('Submit assignment error:', error);
        res.status(500).json({ error: error.message || 'Failed to submit assignment' });
    }
});

router.post('/:id/grade', authenticateToken, [
    body('submissionId').isInt(),
    body('marks').isFloat({ min: 0 }),
    body('feedback').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id: assignmentId } = req.params;
        const { userType } = req.user;
        const { submissionId, marks, feedback } = req.body;

        if (userType !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }

        const submission = await database.query(`
            SELECT s.*, a.max_marks
            FROM submissions s
            JOIN assignments a ON s.assignment_id = a.assignment_id
            WHERE s.submission_id = ? AND s.assignment_id = ?
        `, [submissionId, assignmentId]);

        if (submission.length === 0) {
            return res.status(404).json({ error: 'Submission not found' });
        }

        if (marks > submission[0].max_marks) {
            return res.status(400).json({ error: 'Marks cannot exceed maximum marks' });
        }

        await database.query(
            `UPDATE submissions 
             SET marks = ?, feedback = ?, status = 'graded'
             WHERE submission_id = ?`,
            [marks, feedback, submissionId]
        );

        const percentage = (marks / submission[0].max_marks) * 100;

        res.json({ 
            message: 'Assignment graded successfully',
            marks,
            percentage,
            maxMarks: submission[0].max_marks
        });
    } catch (error) {
        console.error('Grade assignment error:', error);
        res.status(500).json({ error: 'Failed to grade assignment' });
    }
});

router.get('/:id/submissions', authenticateToken, async (req, res) => {
    try {
        const { id: assignmentId } = req.params;
        const { userType } = req.user;

        if (userType !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }

        const submissions = await database.query(`
            SELECT s.submission_id, s.student_id, s.file_path, s.submitted_at, 
                   s.marks, s.feedback, s.status as submission_status,
                   st.first_name, st.last_name, st.email,
                   a.title as assignment_title, a.max_marks,
                   c.course_code, c.title as course_title
            FROM submissions s
            JOIN students st ON s.student_id = st.student_id
            JOIN assignments a ON s.assignment_id = a.assignment_id
            JOIN courses c ON a.course_id = c.course_id
            WHERE s.assignment_id = ?
            ORDER BY s.submitted_at DESC
        `, [assignmentId]);

        res.json(submissions);
    } catch (error) {
        console.error('Get submissions error:', error);
        res.status(500).json({ error: 'Failed to fetch submissions' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const assignment = await database.query(`
            SELECT a.*, c.course_code, c.title as course_title
            FROM assignments a
            JOIN courses c ON a.course_id = c.course_id
            WHERE a.assignment_id = ?
        `, [id]);

        if (assignment.length === 0) {
            return res.status(404).json({ error: 'Assignment not found' });
        }

        res.json(assignment[0]);
    } catch (error) {
        console.error('Get assignment error:', error);
        res.status(500).json({ error: 'Failed to fetch assignment' });
    }
});

router.put('/:id', authenticateToken, [
    body('title').optional().trim().escape(),
    body('description').optional().trim(),
    body('dueDate').optional().isISO8601(),
    body('maxMarks').optional().isFloat({ min: 0 }),
    body('status').optional().isIn(['active', 'closed'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id } = req.params;
        const { userType } = req.user;
        const { title, description, dueDate, maxMarks, status } = req.body;

        if (userType !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }

        const updates = [];
        const values = [];

        if (title) {
            updates.push('title = ?');
            values.push(title);
        }
        if (description !== undefined) {
            updates.push('description = ?');
            values.push(description);
        }
        if (dueDate) {
            updates.push('due_date = ?');
            values.push(new Date(dueDate));
        }
        if (maxMarks !== undefined) {
            updates.push('max_marks = ?');
            values.push(maxMarks);
        }
        if (status !== undefined) {
            updates.push('status = ?');
            values.push(status);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        values.push(id);

        await database.query(
            `UPDATE assignments SET ${updates.join(', ')} WHERE assignment_id = ?`,
            values
        );

        res.json({ message: 'Assignment updated successfully' });
    } catch (error) {
        console.error('Update assignment error:', error);
        res.status(500).json({ error: 'Failed to update assignment' });
    }
});

router.get('/submissions/:id/download', authenticateToken, async (req, res) => {
    try {
        const { id: submissionId } = req.params;
        const { id: userId, userType } = req.user;

        const submission = await database.query(`
            SELECT s.file_path, s.student_id, a.course_id
            FROM submissions s
            JOIN assignments a ON s.assignment_id = a.assignment_id
            JOIN enrollments e ON a.course_id = e.course_id
            WHERE s.submission_id = ? AND (s.student_id = ? OR ? = 'admin')
        `, [submissionId, userId, userType]);

        if (submission.length === 0) {
            return res.status(404).json({ error: 'Submission not found or access denied' });
        }

        const filePath = submission[0].file_path;

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'File not found' });
        }

        const filename = path.basename(filePath);
        
        res.download(filePath, filename);
    } catch (error) {
        console.error('Download file error:', error);
        res.status(500).json({ error: 'Failed to download file' });
    }
});

module.exports = router;