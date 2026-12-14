import { defineStore } from "pinia";
import { getUserProfile } from "../api/users.js";
import { getDataFromCookieByKey, removeCookie } from "../utils/cookie.js";
import { coachPages } from "../config/coachPages.js";
import { adminPages } from "../config/adminPages.js";

export const useUserStore = defineStore("currentUser", {
  state: () => ({
    name: "",
    id: "",
    ranges: [],
  }),
  getters: {
    hasPermission: (state) => (range) => state.ranges.includes(range),
    coachMenu() {
      return coachPages.filter((page) => this.hasPermission(page.meta.permission));
    },
    coachHome() {
      return this.coachMenu.length ? "/coach/" + this.coachMenu[0].path : "";
    },
    adminMenu() {
      return adminPages.filter((page) => this.hasPermission(page.meta.permission));
    },
    adminHome() {
      return this.adminMenu.length ? "/admin/" + this.adminMenu[0].path : "";
    },
  },
  actions: {
    async refresh() {
      const token = getDataFromCookieByKey("token");
      if (!token) return this.$reset();
      try {
        const { data } = await getUserProfile();
        if (token !== getDataFromCookieByKey("token")) return;
        const { id, name, ranges } = data.user;
        const permissions = ranges.flatMap((system) => system.sub_ranges.map((item) => item.name));
        this.$patch({ id, name, ranges: permissions });
      } catch (error) {
        if (token !== getDataFromCookieByKey("token")) return;
        this.$reset();
        if (error.response?.status === 401) removeCookie("token");
        else throw error;
      }
    },
    setUserName(name) {
      this.name = name;
    },
  },
});
