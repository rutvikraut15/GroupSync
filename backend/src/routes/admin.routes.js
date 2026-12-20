const express = require('express');
const adminController = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/dashboard', adminController.getDashboard);
router.get('/analytics', adminController.getAnalytics);
router.get('/assignments/:id/progress', adminController.getAssignmentProgress);
router.get('/groups', adminController.getGroupsOverview);
router.get('/students', adminController.getStudentsOverview);

module.exports = router;
