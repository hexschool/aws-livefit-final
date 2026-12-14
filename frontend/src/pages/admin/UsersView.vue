<template>
  <section class="mx-auto max-w-5xl text-white">
    <h2 class="text-3xl font-bold">使用者管理</h2>
    <p class="mt-2 text-primary-300">{{ manageRoles ? "「編輯角色」可勾選多個角色。「個人權限」只調整這位會員能使用的服務。" : "在「編輯角色」授予或撤銷教練資格。" }}</p>
    <form class="my-7 flex gap-2" role="search" @submit.prevent="load(1)">
      <input v-model.trim="query" type="search" maxlength="320" aria-label="搜尋姓名或信箱"
        class="min-w-0 w-full max-w-md rounded-lg border border-primary-600 bg-primary-800 px-4 py-2.5 focus:border-secondary-600"
        placeholder="搜尋姓名或 Email" />
      <button class="rounded-lg bg-secondary-800 px-5 font-semibold text-black whitespace-nowrap" :disabled="busy">搜尋</button>
    </form>
    <p v-if="notice" role="status" class="mb-4 text-success-200">{{ notice }}</p>
    <p v-if="error" role="alert" class="mb-4 text-red-400">{{ error }}</p>
    <div class="overflow-hidden rounded-xl border border-primary-700">
      <div class="flex items-center justify-between bg-primary-800 px-5 py-4">
        <h3 class="font-bold">會員清單 <span class="ml-1 text-sm text-primary-300">{{ total }} 人</span></h3>
        <button type="button" class="text-sm text-secondary-500 hover:underline" @click="load(page)" :disabled="busy">重新整理</button>
      </div>
      <div class="hidden md:grid grid-cols-[minmax(0,1fr)_1fr_12rem] gap-3 px-5 py-3 text-sm text-primary-300">
        <span>姓名與信箱</span><span>目前角色</span><span class="text-center">操作</span>
      </div>
      <p v-if="!users.length" class="border-t border-primary-700 p-8 text-center text-primary-300">
        {{ busy ? "讀取中…" : "查無會員，請更換搜尋條件。" }}
      </p>
      <div v-for="user in users" :key="user.id"
        class="grid gap-4 items-center border-t border-primary-700 px-5 py-5 md:grid-cols-[minmax(0,1fr)_1fr_12rem] hover:bg-white/5">
        <div class="min-w-0">
          <div class="font-semibold break-all">{{ user.name }} <span v-if="user.id === session.id" class="text-sm text-primary-300">（你）</span></div>
          <div class="text-sm mt-1 text-primary-300 break-all !select-text">{{ user.email }}</div>
        </div>
        <div class="flex gap-2 flex-wrap">
          <span v-for="name in user.roles" :key="name" class="rounded-md px-2.5 py-1 text-sm font-medium break-all"
            :class="name === 'coach' ? 'bg-emerald-900 text-emerald-200' : name === 'member' ? 'bg-primary-800 text-neutral-300' : 'bg-orange-950 text-orange-200'">
            {{ labels[name] }}
          </span>
          <span v-if="user.customized" class="rounded-md border border-secondary-600 px-2.5 py-1 text-sm text-secondary-500">個別設定</span>
        </div>
        <div class="flex flex-col gap-2">
          <div v-if="canEdit(user)" class="flex gap-2">
            <button class="flex-1 rounded-lg border border-secondary-600 text-secondary-500 py-2 hover:bg-secondary-800 hover:text-black"
              @click="edit(user)">編輯角色</button>
            <button v-if="manageRoles" class="flex-1 rounded-lg border border-primary-500 py-2 hover:bg-primary-700"
              @click="personal = user">個人權限</button>
          </div>
          <span v-else class="text-sm text-primary-400 md:text-center">{{ user.id === session.id ? "目前帳號" : "受保護" }}</span>
          <button v-if="manageRoles" type="button" class="py-1 text-sm text-primary-200 hover:underline"
            @click="historyTarget = { type: 'user', key: user.id, label: user.name + ' · ' + user.email }">異動紀錄</button>
        </div>
      </div>
    </div>
    <nav v-if="pages > 1" class="mt-6 flex items-center justify-center gap-6" aria-label="會員分頁">
      <button :disabled="page <= 1 || busy" @click="load(page - 1)" class="disabled:opacity-40">上一頁</button>
      <span>{{ page }} / {{ pages }}</span>
      <button :disabled="page >= pages || busy" @click="load(page + 1)" class="disabled:opacity-40">下一頁</button>
    </nav>

    <UserPermissions v-if="personal" :user="personal" :labels="labels" @close="personal = null" @saved="savedPersonal" />
    <dialog ref="dialog" @cancel="saving && $event.preventDefault()" aria-labelledby="edit-title" class="m-auto w-[min(30rem,92vw)] rounded-2xl bg-primary-800 p-6 text-white backdrop:bg-black/75">
      <form v-if="target" @submit.prevent="save">
        <h3 id="edit-title" class="text-2xl font-bold">編輯角色</h3>
        <p class="mt-2 mb-5 break-all">{{ target.name }} · {{ target.email }}</p>
        <label v-for="role in options" :key="role.name"
          class="flex gap-3 items-start py-3 border-t border-primary-700 cursor-pointer">
          <input type="checkbox" v-model="selected" :value="role.name" :disabled="role.name === 'member' || saving"
            class="mt-1 w-5 h-5 shrink-0 accent-secondary-800" />
          <span class="break-all">
            <strong>{{ role.cht_name }}</strong>
            <span class="block mt-1 text-sm text-primary-300">{{ role.description }}
              <span v-if="role.name !== 'member'" class="block text-secondary-500">
                {{ role.ranges.flatMap((group) => group.sub_ranges.map((item) => item.cht_name)).join("、") || "未開放服務" }}
              </span></span>
          </span>
        </label>
        <p v-if="target.roles.includes('coach') && !selected.includes('coach')" class="mt-3 text-amber-300">
          若其他角色也沒有教練服務，將隱藏教練頁並停止新報名。既有資料會保留。
        </p>
        <div v-if="target.customized" class="mt-4 rounded-lg border border-amber-600 p-3">
          <p class="text-sm text-amber-300">儲存角色會清除此人的個別設定，改用勾選角色的權限。</p>
          <p class="mt-2 text-sm">{{ exceptions }}</p>
          <label class="mt-3 flex items-center gap-2">
            <input type="checkbox" v-model="reset" :disabled="saving || !exceptions" class="size-5 accent-secondary-800" />
            確認清除個別設定
          </label>
        </div>
        <p v-if="formError" class="mt-3 text-red-400" role="alert">{{ formError }}</p>
        <div class="mt-6 flex justify-end gap-3">
          <button type="button" @click="dialog.close()" class="px-4 py-2" :disabled="saving">取消</button>
          <button class="rounded-lg bg-secondary-800 px-5 py-2 text-black font-semibold disabled:opacity-50" :disabled="saving || !changed || (target.customized && !reset)">儲存角色</button>
        </div>
      </form>
    </dialog>
    <PermissionHistory v-if="historyTarget" :target="historyTarget" :roles="roles" @close="historyTarget = null" />
  </section>
</template>

<script setup>
import PermissionHistory from "./PermissionHistory.vue";
import { computed, onMounted, ref } from "vue";
import UserPermissions from "./UserPermissions.vue";
import { getRoles, getUsers, getUserPermissions, setUserRoles } from "../../api/permission.js";
import { useUserStore } from "../../stores/user.js";

const session = useUserStore();
const query = ref("");
const page = ref(1);
const pages = ref(0);
const total = ref(0);
const users = ref([]);
const historyTarget = ref(null);
const roles = ref([]);
const busy = ref(false);
const saving = ref(false);
const error = ref("");
const notice = ref("");
const dialog = ref(null);
const target = ref(null);
const personal = ref(null);
const reset = ref(false);
const exceptions = ref("");
const selected = ref([]);
const formError = ref("");
const manageRoles = computed(() => session.hasPermission("admin_role_management"));
const labels = computed(() => Object.fromEntries(roles.value.map((r) => [r.name, r.cht_name])));
const options = computed(() => {
  const standard = ["member", "coach"];
  const rank = (role) => standard.includes(role.name) ? standard.indexOf(role.name) : 2;
  return roles.value.filter((role) => role.name !== "admin" && (manageRoles.value || standard.includes(role.name)))
    .sort((a, b) => rank(a) - rank(b));
});
const changed = computed(() => selected.value.length !== target.value.roles.length ||
  target.value.roles.some((name) => !selected.value.includes(name)));

function canEdit(user) {
  if (user.id === session.id || user.roles.includes("admin")) return false;
  return manageRoles.value || (!user.customized && user.roles.every((name) => ["member", "coach"].includes(name)));
}

async function load(number) {
  if (busy.value) return;
  busy.value = true;
  error.value = notice.value = "";
  try {
    const [list, roleList] = await Promise.all([getUsers({ q: query.value, page: number }), getRoles()]);
    roles.value = roleList.data;
    users.value = list.data.users;
    total.value = list.data.total;
    pages.value = list.data.pages;
    page.value = number;
  } catch (e) {
    error.value = e.response?.data?.message || "讀取失敗，請重新整理。";
  } finally {
    busy.value = false;
  }
}

function savedPersonal(data) {
  personal.value.customized = Boolean(data.customized);
  personal.value.roles = data.roles;
  notice.value = data.name + (data.customized ? " 的個人權限已更新。" : " 已恢復使用角色預設權限。");
}

async function edit(user) {
  reset.value = false;
  exceptions.value = "";
  target.value = user;
  selected.value = [...user.roles];
  formError.value = "";
  dialog.value.showModal();
  dialog.value.scrollTop = 0;
  if (!user.customized) return;
  try {
    const { data } = await getUserPermissions(user.id);
    if (target.value.id !== user.id) return;
    exceptions.value = data.overrides.map((item) => (item.allowed ? "個人加開" : "個人停用") + "「" + item.name + "」").join("、");
    if (!exceptions.value) formError.value = "個人設定已變更，請重新整理會員清單。";
  } catch (e) {
    if (target.value.id === user.id) formError.value = e.response?.data?.message || "讀取個人設定失敗，請重新整理。";
  }
}

async function save() {
  if (saving.value || !changed.value || (target.value.customized && !reset.value)) return;
  saving.value = true;
  try {
    const { data } = await setUserRoles(target.value.id, selected.value, reset.value);
    target.value.customized = Boolean(data.user.customized);
    target.value.roles = data.user.roles;
    notice.value = target.value.name + " 的角色已更新。";
    dialog.value.close();
  } catch (e) {
    formError.value = e.response?.data?.message || "角色未儲存，請再試一次。";
  } finally {
    saving.value = false;
  }
}

onMounted(() => load(1));
</script>
