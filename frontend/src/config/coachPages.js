// 每個服務有獨立的 API 權限，選單和路由守衛共用這份對照。
export const coachPages = [
  {
    path: "profile",
    meta: { title: "教練資料", permission: "coach_profile" },
    component: () => import("../pages/coach/ProfileView.vue"),
  },
  {
    path: "courses",
    meta: { title: "課程管理", permission: "coach_courses" },
    component: () => import("../pages/coach/CoursesView.vue"),
  },
  {
    path: "earnings",
    meta: { title: "課程分潤", permission: "coach_revenue" },
    component: () => import("../pages/coach/EarningsView.vue"),
  },
];
