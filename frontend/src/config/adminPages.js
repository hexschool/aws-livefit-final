// 路由與側欄共用同一份權限表。
export const adminPages = [
  {
    path: "users",
    meta: { title: "使用者管理", permission: "admin_user_management" },
    component: () => import("../pages/admin/UsersView.vue"),
  },
  {
    path: "roles",
    meta: { title: "角色管理", permission: "admin_role_management" },
    component: () => import("../pages/admin/RolesView.vue"),
  },
  {
    path: "skills",
    meta: { title: "教練技能管理", permission: "admin_skill_management" },
    component: () => import("../pages/admin/SkillsView.vue"),
  },
];
