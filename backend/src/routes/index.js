const express = require('express');
const authRoutes = require('./auth.routes');
const studentRoutes = require('./student.routes');
const groupRoutes = require('./group.routes');
const courseRoutes = require('./course.routes');
const assignmentRoutes = require('./assignment.routes');
const submissionRoutes = require('./submission.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'GroupSync API is healthy.',
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/students', studentRoutes);
router.use('/groups', groupRoutes);
router.use('/courses', courseRoutes);
router.use('/assignments', assignmentRoutes);
router.use('/submissions', submissionRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
