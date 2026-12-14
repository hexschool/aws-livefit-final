import { createRouter, createWebHistory } from "vue-router";
import { useUserStore } from "../stores/user";
import { coachPages } from "../config/coachPages.js";
import { adminPages } from "../config/adminPages.js";

const routes = [
  {
    path: "/",
    component: () => import("../pages/public/HomeView.vue"),
  },
  {
    path: "/coaches",
    component: () => import("../pages/public/CoachesView.vue"),
  },
  {
    path: "/coaches/:coachId",
    component: () => import("../pages/public/CoachDetail.vue"),
  },
  {
    path: "/fitness-plans",
    component: () => import("../pages/public/FitnessPlans.vue"),
  },
  {
    path: "/login",
    component: () => import("../pages/public/auth/LoginView.vue"),
  },
  {
    path: "/signup",
    component: () => import("../pages/public/auth/SignupView.vue"),
  },
  {
    path: "/user",
    component: () => import("../pages/user/UserLayout.vue"),
    redirect: "/user/dashboard",
    meta: { permission: "member_center" },
    children: [
      {
        path: "dashboard",
        component: () => import("../pages/user/DashboardView.vue"),
      },
      {
        path: "profile",
        component: () => import("../pages/user/ProfileView.vue"),
      },
      {
        path: "orders",
        component: () => import("../pages/user/OrdersView.vue"),
      },
    ],
  },
  {
    path: "/coach",
    component: () => import("../pages/coach/CoachLayout.vue"),
    meta: { requiresAuth: true },
    children: coachPages,
  },
  {
    path: "/admin",
    component: () => import("../pages/admin/AdminLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      ...adminPages,
      {
        path: "roles/create",
        meta: { permission: "admin_role_management" },
        component: () => import("../pages/admin/RoleEditor.vue"),
      },
      {
        path: "roles/:name/edit",
        meta: { permission: "admin_role_management" },
        component: () => import("../pages/admin/RoleEditor.vue"),
      },
      { path: "promote-trainer", redirect: "/admin/users" },
      { path: "dashboard", redirect: "/admin" },
    ],
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/",
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    return { top: 0 };
  },
});

function redirectFor(to, user) {
  const { requiresAuth, permission } = to.meta;
  if (!user.id && (requiresAuth || permission)) return "/login";
  if (to.path === "/admin" || to.path === "/admin/") {
    return user.adminHome || "/user/dashboard";
  }
  if (to.path === "/coach" || to.path === "/coach/") return user.coachHome || "/user/dashboard";
  if (permission && !user.hasPermission(permission)) {
    if (to.path.startsWith("/coach/") && user.coachHome) return user.coachHome;
    if (to.path.startsWith("/admin/") && user.adminHome) return user.adminHome;
    return user.hasPermission("member_center") ? "/user/dashboard" : "/";
  }
}

router.beforeEach(async (to) => {
  const user = useUserStore();
  await user.refresh();
  return redirectFor(to, user);
});

// 從另一個分頁回來時，重新取得管理員剛調整的權限。
window.addEventListener("focus", async () => {
  const user = useUserStore();
  try {
    await user.refresh();
  } catch {
    // 連線失敗時 refresh 已清空本機權限。
  }
  const redirect = redirectFor(router.currentRoute.value, user);
  if (redirect) router.replace(redirect);
});

export default router;
