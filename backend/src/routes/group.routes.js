const express = require('express');
const groupController = require('../controllers/group.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createGroupSchema, addMemberSchema } = require('../validators/group.validator');

const router = express.Router();

router.use(authenticate);

router.get('/my-group', authorize('STUDENT'), groupController.getMyGroup);
router.post('/', authorize('STUDENT'), validate(createGroupSchema), groupController.createGroup);
router.get('/', authorize('ADMIN'), groupController.listGroups);
router.get('/:id', authorize('ADMIN', 'STUDENT'), groupController.getGroupById);
router.post('/:id/members', authorize('STUDENT'), validate(addMemberSchema), groupController.addMember);
router.delete('/:id/members/:userId', authorize('STUDENT', 'ADMIN'), groupController.removeMember);

module.exports = router;
