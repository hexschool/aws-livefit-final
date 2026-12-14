import request from "./request.js";

export const getUsers = (params) => request.get("admin/users/list", { params });
export const getRoles = () => request.get("admin/permission/roles");
export const getRanges = (role = "") => request.get("admin/permission/ranges", { params: { role } });
export const createRole = (role) => request.post("admin/permission/role", role);
export const updateRole = (role) => request.put(`admin/permission/role/${role.name}`, role);
export const updateRoleRanges = (name, ranges) =>
  request.put(`admin/permission/role/${name}/ranges`, { ranges });
export const setUserRoles = (id, roles, reset = false) =>
  request.put(`admin/users/${id}/permission/roles`, { roles, reset });
export const getUserPermissions = (id) => request.get(`admin/users/${id}/permissions`);
export const updateUserRanges = (id, ranges) =>
  request.put(`admin/users/${id}/permission/ranges`, { ranges });

export const getPermissionHistory = (type, target, before) =>
  request.get("admin/permission/history", { params: { type, target, before } });
