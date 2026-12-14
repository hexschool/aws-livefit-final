<template>
  <section class="mx-auto max-w-5xl text-white">
    <div class="flex items-center justify-between gap-4">
      <h2 class="text-3xl font-bold">角色管理</h2>
      <RouterLink to="/admin/roles/create" class="rounded-lg bg-secondary-800 px-5 py-2.5 font-semibold text-black">新增角色</RouterLink>
    </div>
    <p class="mt-3 text-primary-300">在這裡勾選每個角色可以使用的服務，再到「使用者管理」指派角色。</p>
    <p v-if="error" role="alert" class="mt-5 text-red-400">{{ error }}</p>
    <ul class="mt-7 divide-y divide-primary-700 rounded-xl border border-primary-700">
      <li v-for="role in roles" :key="role.name" class="grid items-center gap-4 p-5 md:grid-cols-[1fr_2fr_7rem]">
        <div class="break-all">
          <h3 class="font-bold">{{ role.cht_name }}</h3>
          <span class="text-sm text-primary-300">{{ role.name }}</span>
        </div>
        <div class="min-w-0">
          <p v-if="role.description" class="mb-2 break-all text-sm text-primary-300">{{ role.description }}</p>
          <div class="flex flex-wrap gap-2">
            <span v-for="item in role.ranges.flatMap(group => group.sub_ranges)" :key="item.id"
              class="rounded-md bg-primary-800 px-2.5 py-1 text-sm">{{ item.cht_name }}</span>
            <span v-if="!role.ranges.length" class="text-sm text-amber-300">未開放服務</span>
          </div>
        </div>
        <div class="flex flex-col gap-2">
          <span v-if="role.locked" class="text-sm text-primary-400 md:text-center">系統保留</span>
          <RouterLink v-else :to="`/admin/roles/${role.name}/edit`" class="rounded-lg border border-secondary-600 py-2 text-center text-secondary-500 hover:bg-secondary-800 hover:text-black">
            編輯權限
          </RouterLink>
          <button type="button" class="py-1 text-sm text-primary-200 hover:underline"
            @click="historyTarget = { type: 'role', key: role.name, label: role.cht_name + ' · ' + role.name }">異動紀錄</button>
        </div>
      </li>
    </ul>
    <PermissionHistory v-if="historyTarget" :target="historyTarget" :roles="roles" @close="historyTarget = null" />
  </section>
</template>

<script setup>
import PermissionHistory from "./PermissionHistory.vue";
import { onMounted, ref } from "vue";
import { getRoles } from "../../api/permission.js";

const historyTarget = ref(null);
const roles = ref([]);
const error = ref("");
onMounted(async () => {
  try {
    roles.value = (await getRoles()).data;
  } catch (e) {
    error.value = e.response?.data?.message || "無法讀取角色，請重新整理。";
  }
});
</script>
