const groupService = require('../services/group.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const createGroup = asyncHandler(async (req, res) => {
  const group = await groupService.createGroup(req.body, req.user);
  return sendSuccess(res, 'Group created successfully. You are now the group leader.', group, 201);
});

const getMyGroup = asyncHandler(async (req, res) => {
  const group = await groupService.getMyGroup(req.user.id);
  return sendSuccess(res, group ? 'Group retrieved successfully.' : 'You are not in a group yet.', group, 200);
});

const listGroups = asyncHandler(async (req, res) => {
  const { groups, meta } = await groupService.listGroups(req.query);
  return sendSuccess(res, 'Groups retrieved successfully.', groups, 200, meta);
});

const getGroupById = asyncHandler(async (req, res) => {
  const group = await groupService.getGroupById(req.params.id, req.user);
  return sendSuccess(res, 'Group details retrieved successfully.', group, 200);
});

const addMember = asyncHandler(async (req, res) => {
  const member = await groupService.addMemberToGroup(req.params.id, req.body, req.user);
  return sendSuccess(res, `${member.user.name} has been added to the group.`, member, 201);
});

const removeMember = asyncHandler(async (req, res) => {
  const result = await groupService.removeMemberFromGroup(req.params.id, req.params.userId, req.user);
  return sendSuccess(res, 'Member removed from the group.', result, 200);
});

module.exports = {
  createGroup,
  getMyGroup,
  listGroups,
  getGroupById,
  addMember,
  removeMember,
};
