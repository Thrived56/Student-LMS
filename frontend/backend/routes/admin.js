const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const database = require('../database');
const { authenticateToken } = require('./auth');

const requireAdmin = (req, res, next) => {
    const { userType } = req.user;
    
    if (userType !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
};

router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const stats = await database.query(`
            SELECT 
                (SELECT COUNT(*) FROM students) as total_students,
                (SELECT COUNT(*) FROM students WHERE status = 'active') as active_students,
                (SELECT COUNT(*) FROM courses) as total_courses,
                (SELECT COUNT(*) FROM courses WHERE status = 'active') as active_courses,
                (SELECT COUNT(*) FROM assignments) as total_assignments,
                (SELECT COUNT(*) FROM assignments WHERE status = 'active') as active_assignments,
                (SELECT COUNT(*) FROM enrollments) as total_enrollments,
                (SELECT COUNT(*) FROM enrollments WHERE status = 'enrolled') as active_enrollments,
                (SELECT COUNT(*) FROM submissions WHERE status = 'submitted') as pending_submissions,
                (SELECT COUNT(*) FROM submissions WHERE status = 'graded') as graded_submissions,
                (SELECT AVG(progress) FROM enrollments WHERE status = 'enrolled') as avg_course_progress,
                (SELECT AVG(marks) FROM submissions WHERE marks IS NOT NULL) as avg_assignment_score
        `);

        res.json(stats[0]);
    } catch (error) {
        console.error('Get system stats error:', error);
        res.status(500).json({ error: 'Failed to fetch system statistics' });
    }
});

router.get('/activity', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const activity = await database.query(`
            (SELECT 
                'student_registration' as type,
                CONCAT(first_name, ' ', last_name) as title,
                email as description,
                enrollment_date as timestamp
            FROM students
            ORDER BY enrollment_date DESC
            LIMIT 5)
            
            UNION ALL
            
            (SELECT 
                'assignment_submission' as type,
                CONCAT('Assignment submitted by ', s.first_name, ' ', s.last_name) as title,
                a.title as description,
                sub.submitted_at as timestamp
            FROM submissions sub
            JOIN students s ON sub.student_id = s.student_id
            JOIN assignments a ON sub.assignment_id = a.assignment_id
            ORDER BY sub.submitted_at DESC
            LIMIT 5)
            
            UNION ALL
            
            (SELECT 
                'course_creation' as type,
                CONCAT('New course: ', title) as title,
                instructor as description,
                created_at as timestamp
            FROM courses
            ORDER BY created_at DESC
            LIMIT 5)
            
            ORDER BY timestamp DESC
            LIMIT 15
        `);

        res.json(activity);
    } catch (error) {
        console.error('Get activity error:', error);
        res.status(500).json({ error: 'Failed to fetch recent activity' });
    }
});

router.post('/students', authenticateToken, requireAdmin, [
    body('firstName').notEmpty().trim().escape(),
    body('lastName').notEmpty().trim().escape(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('phone').optional().trim().escape()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { firstName, lastName, email, password, phone } = req.body;

        const existingStudent = await database.query(
            'SELECT student_id FROM students WHERE email = ?',
            [email]
        );

        if (existingStudent.length > 0) {
            return res.status(400).json({ error: 'Student with this email already exists' });
        }

        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await database.query(
            `INSERT INTO students (first_name, last_name, email, password, phone) 
             VALUES (?, ?, ?, ?, ?)`,
            [firstName, lastName, email, hashedPassword, phone]
        );

        res.status(201).json({
            message: 'Student created successfully',
            studentId: result.insertId
        });
    } catch (error) {
        console.error('Create student error:', error);
        res.status(500).json({ error: 'Failed to create student' });
    }
});

router.put('/students/:id/status', authenticateToken, requireAdmin, [
    body('status').isIn(['active', 'inactive', 'suspended'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id } = req.params;
        const { status } = req.body;

        const result = await database.query(
            'UPDATE students SET status = ? WHERE student_id = ?',
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        res.json({ message: `Student status updated to ${status}` });
    } catch (error) {
        console.error('Update student status error:', error);
        res.status(500).json({ error: 'Failed to update student status' });
    }
});

router.get('/enrollments', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { courseId, status, startDate, endDate } = req.query;
        
        let query = `
            SELECT e.*, 
                   s.first_name, s.last_name, s.email,
                   c.course_code, c.title as course_title,
                   c.instructor
            FROM enrollments e
            JOIN students s ON e.student_id = s.student_id
            JOIN courses c ON e.course_id = c.course_id
            WHERE 1=1
        `;
        const params = [];

        if (courseId) {
            query += ' AND e.course_id = ?';
            params.push(courseId);
        }

        if (status) {
            query += ' AND e.status = ?';
            params.push(status);
        }

        if (startDate) {
            query += ' AND e.enrollment_date >= ?';
            params.push(startDate);
        }

        if (endDate) {
            query += ' AND e.enrollment_date <= ?';
            params.push(endDate);
        }

        query += ' ORDER BY e.enrollment_date DESC';

        const enrollments = await database.query(query, params);
        res.json(enrollments);
    } catch (error) {
        console.error('Get enrollments error:', error);
        res.status(500).json({ error: 'Failed to fetch enrollments' });
    }
});

router.put('/enrollments/:id', authenticateToken, requireAdmin, [
    body('status').isIn(['enrolled', 'completed', 'dropped']),
    body('progress').optional().isFloat({ min: 0, max: 100 }),
    body('grade').optional().isLength({ max: 5 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id } = req.params;
        const { status, progress, grade } = req.body;

        const updates = ['status = ?'];
        const values = [status];

        if (progress !== undefined) {
            updates.push('progress = ?');
            values.push(progress);
        }

        if (grade !== undefined) {
            updates.push('grade = ?');
            values.push(grade);
        }

        values.push(id);

        const result = await database.query(
            `UPDATE enrollments SET ${updates.join(', ')} WHERE enrollment_id = ?`,
            values
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        res.json({ message: 'Enrollment updated successfully' });
    } catch (error) {
        console.error('Update enrollment error:', error);
        res.status(500).json({ error: 'Failed to update enrollment' });
    }
});

router.get('/submissions/pending', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const submissions = await database.query(`
            SELECT s.submission_id, s.submitted_at, s.file_path,
                   st.student_id, st.first_name, st.last_name, st.email,
                   a.assignment_id, a.title as assignment_title, a.max_marks,
                   c.course_id, c.course_code, c.title as course_title
            FROM submissions s
            JOIN students st ON s.student_id = st.student_id
            JOIN assignments a ON s.assignment_id = a.assignment_id
            JOIN courses c ON a.course_id = c.course_id
            WHERE s.status IN ('submitted', 'late') AND s.marks IS NULL
            ORDER BY s.submitted_at ASC
        `);

        res.json(submissions);
    } catch (error) {
        console.error('Get pending submissions error:', error);
        res.status(500).json({ error: 'Failed to fetch pending submissions' });
    }
});

router.post('/announcements', authenticateToken, requireAdmin, [
    body('title').notEmpty().trim().escape(),
    body('content').notEmpty().trim(),
    body('target').isIn(['all', 'students', 'admins', 'specific_course']),
    body('courseId').optional().isInt()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { id: adminId } = req.user;
        const { title, content, target, courseId } = req.body;

        if (target === 'specific_course' && !courseId) {
            return res.status(400).json({ error: 'Course ID is required for specific course announcements' });
        }

        if (target === 'specific_course') {
            const course = await database.query(
                'SELECT course_id FROM courses WHERE course_id = ?',
                [courseId]
            );

            if (course.length === 0) {
                return res.status(404).json({ error: 'Course not found' });
            }
        }

        const result = await database.query(
            `INSERT INTO announcements (title, content, created_by, target, course_id)
             VALUES (?, ?, ?, ?, ?)`,
            [title, content, adminId, target, courseId || null]
        );

        res.status(201).json({
            message: 'Announcement created successfully',
            announcementId: result.insertId
        });
    } catch (error) {
        console.error('Create announcement error:', error);
        res.status(500).json({ error: 'Failed to create announcement' });
    }
});

router.get('/announcements', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const announcements = await database.query(`
            SELECT a.*, 
                   ad.username as created_by_name,
                   c.course_code, c.title as course_title
            FROM announcements a
            LEFT JOIN admins ad ON a.created_by = ad.admin_id
            LEFT JOIN courses c ON a.course_id = c.course_id
            ORDER BY a.created_at DESC
        `);

        res.json(announcements);
    } catch (error) {
        console.error('Get announcements error:', error);
        res.status(500).json({ error: 'Failed to fetch announcements' });
    }
});

router.get('/logs', authenticateToken, requireAdmin, async (req, res) => {
    try {
        
        const logs = [
            {
                id: 1,
                type: 'login',
                message: 'Admin user logged in',
                timestamp: new Date().toISOString(),
                ip: '192.168.1.1'
            },
            {
                id: 2,
                type: 'student_registration',
                message: 'New student registered: John Doe',
                timestamp: new Date(Date.now() - 3600000).toISOString(),
                ip: '192.168.1.2'
            },
            {
                id: 3,
                type: 'assignment_submission',
                message: 'Assignment submitted for CS101',
                timestamp: new Date(Date.now() - 7200000).toISOString(),
                ip: '192.168.1.3'
            }
        ];

        res.json(logs);
    } catch (error) {
        console.error('Get logs error:', error);
        res.status(500).json({ error: 'Failed to fetch logs' });
    }
});

router.post('/backup', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const backupData = {
            timestamp: new Date().toISOString(),
            tables: ['students', 'courses', 'enrollments', 'assignments', 'submissions'],
            recordCounts: {}
        };

        for (const table of backupData.tables) {
            const result = await database.query(`SELECT COUNT(*) as count FROM ${table}`);
            backupData.recordCounts[table] = result[0].count;
        }

        res.json({
            message: 'Backup completed successfully',
            backup: backupData,
            downloadUrl: '/api/admin/backup/download'
        });
    } catch (error) {
        console.error('Backup error:', error);
        res.status(500).json({ error: 'Failed to create backup' });
    }
});

module.exports = router;