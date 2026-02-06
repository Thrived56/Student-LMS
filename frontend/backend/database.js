const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const database = require('../database');
const { authenticateToken } = require('./auth');

router.get('/', authenticateToken, async (req, res) => {
    try {
        const { userType } = req.user;
        
        if (userType !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }

        const students = await database.query(`
            SELECT student_id, first_name, last_name, email, phone, 
                   enrollment_date, status, profile_image,
                   (SELECT COUNT(*) FROM enrollments WHERE student_id = students.student_id) as course_count
            FROM students
            ORDER BY enrollment_date DESC
        `);

        res.json(students);
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ error: 'Failed to fetch students' });
    }
});

router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { id: userId, userType } = req.user;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const student = await database.query(`
            SELECT student_id, first_name, last_name, email, phone, 
                   enrollment_date, status, profile_image
            FROM students 
            WHERE student_id = ?
        `, [id]);

        if (student.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        res.json(student[0]);
    } catch (error) {
        console.error('Get student error:', error);
        res.status(500).json({ error: 'Failed to fetch student' });
    }
});

router.put('/:id', authenticateToken, [
    body('firstName').optional().trim().escape(),
    body('lastName').optional().trim().escape(),
    body('phone').optional().trim().escape()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id } = req.params;
        const { id: userId, userType } = req.user;
        const { firstName, lastName, phone } = req.body;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const updates = [];
        const values = [];

        if (firstName) {
            updates.push('first_name = ?');
            values.push(firstName);
        }
        if (lastName) {
            updates.push('last_name = ?');
            values.push(lastName);
        }
        if (phone !== undefined) {
            updates.push('phone = ?');
            values.push(phone);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        values.push(id);

        await database.query(
            `UPDATE students SET ${updates.join(', ')} WHERE student_id = ?`,
            values
        );

        res.json({ message: 'Profile updated successfully' });
    } catch (error) {
        console.error('Update student error:', error);
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

router.get('/:id/courses', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { id: userId, userType } = req.user;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const courses = await database.query(`
            SELECT c.course_id, c.course_code, c.title, c.description, 
                   c.instructor, c.category, c.duration,
                   e.enrollment_date, e.status as enrollment_status, 
                   e.progress, e.grade
            FROM enrollments e
            JOIN courses c ON e.course_id = c.course_id
            WHERE e.student_id = ?
            ORDER BY e.enrollment_date DESC
        `, [id]);

        res.json(courses);
    } catch (error) {
        console.error('Get student courses error:', error);
        res.status(500).json({ error: 'Failed to fetch courses' });
    }
});

router.get('/:id/assignments', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { id: userId, userType } = req.user;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const assignments = await database.query(`
            SELECT a.assignment_id, a.title as assignment_title, 
                   a.description as assignment_desc, a.due_date, a.max_marks,
                   c.course_code, c.title as course_title,
                   s.submitted_at, s.marks, s.feedback, s.status as submission_status,
                   CASE 
                       WHEN s.submitted_at IS NULL THEN 'Not Submitted'
                       WHEN s.submitted_at > a.due_date THEN 'Late'
                       ELSE 'Submitted'
                   END as submission_status_text
            FROM assignments a
            JOIN courses c ON a.course_id = c.course_id
            JOIN enrollments e ON c.course_id = e.course_id AND e.student_id = ?
            LEFT JOIN submissions s ON a.assignment_id = s.assignment_id AND s.student_id = ?
            WHERE e.status = 'enrolled'
            ORDER BY a.due_date ASC
        `, [id, id]);

        res.json(assignments);
    } catch (error) {
        console.error('Get student assignments error:', error);
        res.status(500).json({ error: 'Failed to fetch assignments' });
    }
});

router.get('/:id/progress', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { id: userId, userType } = req.user;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const progress = await database.query(`
            SELECT 
                COUNT(DISTINCT e.course_id) as total_courses,
                SUM(CASE WHEN e.status = 'completed' THEN 1 ELSE 0 END) as completed_courses,
                AVG(e.progress) as avg_progress,
                COUNT(DISTINCT a.assignment_id) as total_assignments,
                SUM(CASE WHEN s.submitted_at IS NOT NULL THEN 1 ELSE 0 END) as submitted_assignments,
                AVG(s.marks) as avg_score
            FROM enrollments e
            LEFT JOIN courses c ON e.course_id = c.course_id
            LEFT JOIN assignments a ON c.course_id = a.course_id
            LEFT JOIN submissions s ON a.assignment_id = s.assignment_id AND s.student_id = e.student_id
            WHERE e.student_id = ?
        `, [id]);

        const stats = progress[0];

        res.json({
            courseStats: {
                total: stats.total_courses || 0,
                completed: stats.completed_courses || 0,
                inProgress: (stats.total_courses || 0) - (stats.completed_courses || 0),
                avgProgress: Math.round(stats.avg_progress || 0)
            },
            assignmentStats: {
                total: stats.total_assignments || 0,
                submitted: stats.submitted_assignments || 0,
                pending: (stats.total_assignments || 0) - (stats.submitted_assignments || 0),
                avgScore: Math.round(stats.avg_score || 0)
            }
        });
    } catch (error) {
        console.error('Get student progress error:', error);
        res.status(500).json({ error: 'Failed to fetch progress' });
    }
});

router.post('/:id/assignments/:assignmentId/submit', authenticateToken, async (req, res) => {
    try {
        const { id, assignmentId } = req.params;
        const { id: userId, userType } = req.user;
        const { filePath, comments } = req.body;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        if (!filePath) {
            return res.status(400).json({ error: 'File path is required' });
        }

        const assignment = await database.query(`
            SELECT a.*, c.course_id 
            FROM assignments a
            JOIN courses c ON a.course_id = c.course_id
            JOIN enrollments e ON c.course_id = e.course_id AND e.student_id = ?
            WHERE a.assignment_id = ? AND a.status = 'active'
        `, [id, assignmentId]);

        if (assignment.length === 0) {
            return res.status(404).json({ error: 'Assignment not found or access denied' });
        }

        const existingSubmission = await database.query(
            'SELECT submission_id FROM submissions WHERE assignment_id = ? AND student_id = ?',
            [assignmentId, id]
        );

        const submissionDate = new Date();
        const dueDate = new Date(assignment[0].due_date);
        const isLate = submissionDate > dueDate;

        if (existingSubmission.length > 0) {
            await database.query(
                `UPDATE submissions 
                 SET file_path = ?, submitted_at = ?, status = ?, feedback = NULL, marks = NULL
                 WHERE assignment_id = ? AND student_id = ?`,
                [filePath, submissionDate, isLate ? 'late' : 'submitted', assignmentId, id]
            );
        } else {
            await database.query(
                `INSERT INTO submissions (assignment_id, student_id, file_path, submitted_at, status)
                 VALUES (?, ?, ?, ?, ?)`,
                [assignmentId, id, filePath, submissionDate, isLate ? 'late' : 'submitted']
            );
        }

        res.json({ 
            message: 'Assignment submitted successfully',
            isLate,
            submissionDate
        });
    } catch (error) {
        console.error('Submit assignment error:', error);
        res.status(500).json({ error: 'Failed to submit assignment' });
    }
});

router.post('/:id/enroll', authenticateToken, [
    body('courseId').isInt()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id } = req.params;
        const { id: userId, userType } = req.user;
        const { courseId } = req.body;

        if (userType === 'student' && parseInt(id) !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const course = await database.query(`
            SELECT course_id, max_students, current_students 
            FROM courses 
            WHERE course_id = ? AND status = 'active'
        `, [courseId]);

        if (course.length === 0) {
            return res.status(404).json({ error: 'Course not found or inactive' });
        }

        if (course[0].current_students >= course[0].max_students) {
            return res.status(400).json({ error: 'Course is full' });
        }

        const existingEnrollment = await database.query(
            'SELECT enrollment_id FROM enrollments WHERE student_id = ? AND course_id = ?',
            [id, courseId]
        );

        if (existingEnrollment.length > 0) {
            return res.status(400).json({ error: 'Already enrolled in this course' });
        }

        await database.query(
            'INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)',
            [id, courseId]
        );

        await database.query(
            'UPDATE courses SET current_students = current_students + 1 WHERE course_id = ?',
            [courseId]
        );

        res.json({ message: 'Enrolled in course successfully' });
    } catch (error) {
        console.error('Enrollment error:', error);
        res.status(500).json({ error: 'Failed to enroll in course' });
    }
});

module.exports = router;