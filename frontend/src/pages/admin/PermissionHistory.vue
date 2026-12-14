<template>
  <dialog ref="dialog" aria-labelledby="history-title" @close="$emit('close')"
    class="m-auto w-[min(38rem,94vw)] max-h-[86dvh] rounded-2xl border border-primary-600 bg-primary-900 text-white backdrop:bg-black/75">
    <header class="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-primary-700 bg-primary-900 p-5">
      <div>
        <h3 id="history-title" class="text-2xl font-bold">權限異動紀錄</h3>
        <p class="mt-1 break-all text-primary-200">{{ target.label }}</p>
      </div>
      <button type="button" class="shrink-0 rounded-lg border border-primary-500 px-4 py-2 hover:bg-primary-700"
        @click="dialog.close()">關閉</button>
    </header>
    <div class="p-5">
      <p v-if="entries.length" class="mb-4 text-sm text-primary-300">
        {{ target.type === "user" ? "這裡顯示直接指派的角色與個人權限。角色本身的變動請到「角色管理」查看。" : "這裡顯示角色資料與服務變更。成員的指派紀錄請到「使用者管理」查看。" }}
      </p>
      <ol class="space-y-4">
        <li v-for="entry in entries" :key="entry.id" class="rounded-xl border border-primary-700 bg-primary-800 p-4">
          <div class="flex flex-wrap items-center justify-between gap-1">
            <h4 class="font-bold text-secondary-500">{{ titles[entry.action] || entry.action }}</h4>
            <time class="text-sm tabular-nums text-primary-300" :datetime="entry.created_at">{{ dates.format(new Date(entry.created_at)) }}</time>
          </div>
          <p class="mt-1 mb-3 text-sm break-all"><span class="mr-2 text-primary-300">操作人</span>{{ entry.actor_name || entry.actor_id }}</p>
          <dl class="divide-y divide-primary-700 border-y border-primary-700">
            <div v-for="change in entry.changes" :key="change.label"
              class="grid gap-1 py-2 sm:grid-cols-[minmax(8rem,1fr)_2fr] sm:gap-4">
              <dt class="break-all text-primary-300">{{ change.label }}</dt>
              <dd class="min-w-0 break-all">
                <span class="text-primary-300">{{ change.from }}</span>
                <span class="mx-2 text-secondary-500" aria-hidden="true">→</span>
                <span class="sr-only">改為</span>{{ change.to }}
              </dd>
            </div>
          </dl>
          <details v-if="entry.actor_name" class="mt-3 text-sm text-primary-300">
            <summary class="cursor-pointer">操作人 ID</summary>
            <code class="break-all !select-text">{{ entry.actor_id }}</code>
          </details>
        </li>
      </ol>
      <p v-if="loading" role="status" class="py-5 text-center">讀取中…</p>
      <p v-else-if="error" role="alert" class="mt-2 text-red-300">{{ error }}</p>
      <p v-else-if="!entries.length" class="py-7 text-center text-primary-300">尚無權限異動紀錄</p>
      <button v-if="!loading && (more || error)" type="button" @click="load"
        class="mt-4 w-full rounded-lg border border-primary-500 py-2.5 hover:bg-primary-800">
        {{ error ? "重新讀取" : "載入更早的紀錄" }}
      </button>
    </div>
  </dialog>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { getPermissionHistory, getRanges } from "../../api/permission.js";
import { permissionChanges } from "./permissionChanges.js";

const props = defineProps({ target: { type: Object, required: true }, roles: { type: Array, required: true } });
defineEmits(["close"]);
const dialog = ref(null);
const entries = ref([]);
const more = ref(null);
const loading = ref(false);
const error = ref("");
const dates = new Intl.DateTimeFormat("zh-TW", { dateStyle: "medium", timeStyle: "medium", hour12: false });
const titles = {
  "user.roles": "調整會員角色",
  "user.ranges": "調整個人權限",
  "role.create": "建立角色",
  "role.update": "編輯角色資料",
  "role.ranges": "調整角色服務",
};
const roleNames = new Map(props.roles.map((role) => [role.name, role.cht_name]));
const serviceNames = new Map();

async function load() {
  if (loading.value) return;
  loading.value = true;
  error.value = "";
  try {
    const { data } = await getPermissionHistory(props.target.type, props.target.key, more.value);
    if (data.entries.length && !serviceNames.size) {
      const { data: groups } = await getRanges();
      groups.flatMap((group) => group.sub_ranges).forEach((item) => serviceNames.set(item.name, item.cht_name));
    }
    entries.value.push(...data.entries.map((entry) => ({
      ...entry, changes: permissionChanges(entry, roleNames, serviceNames),
    })));
    more.value = data.next;
  } catch (e) {
    error.value = e.response?.data?.message || "無法讀取紀錄，請再試一次。";
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  dialog.value.showModal();
  load();
});
</script>
