<template>
  <section class="mx-auto max-w-3xl text-white">
    <RouterLink to="/admin/roles" class="text-primary-300 hover:text-white">← 返回角色管理</RouterLink>
    <p v-if="error" role="alert" class="mt-5 text-red-400">{{ error }}</p>
    <template v-if="ready">
      <h2 class="mt-5 text-3xl font-bold">{{ creating ? "新增角色" : "編輯角色" }}</h2>
      <form v-if="!isCoach" @submit.prevent="saveInfo" class="mt-5 grid gap-4 sm:grid-cols-2">
        <label>角色中文名稱
          <input v-model.trim="form.cht_name" required maxlength="50" placeholder="例如 代課教練"
            class="mt-2 w-full rounded-lg border border-primary-600 bg-primary-800 px-3 py-2" />
        </label>
        <label>角色英文名稱
          <input v-model.trim="form.name" required :disabled="!creating" pattern="[a-zA-Z0-9_\-]{1,50}"
            title="限英文、數字、底線與連字號" placeholder="例如 substitute_coach"
            class="mt-2 w-full rounded-lg border border-primary-600 bg-primary-800 px-3 py-2 disabled:text-primary-400" />
        </label>
        <label class="sm:col-span-2">描述
          <input v-model.trim="form.description" maxlength="200" placeholder="可以管理自己的課程"
            class="mt-2 w-full rounded-lg border border-primary-600 bg-primary-800 px-3 py-2" />
        </label>
        <button v-if="!creating" :disabled="saving" class="justify-self-start rounded-lg border border-primary-500 px-4 py-2">更新角色資料</button>
      </form>
      <div v-else class="mt-5 flex items-baseline gap-3">
        <h3 class="text-xl font-bold">{{ form.cht_name }}</h3>
        <span class="text-primary-300">{{ form.name }}</span>
      </div>

      <div class="mt-6 flex items-center justify-between">
        <h3 class="text-xl font-bold">服務權限</h3>
        <span class="text-sm text-primary-300">已勾選 {{ selected.length }} 項</span>
      </div>
      <p class="mt-2 text-primary-300">
        {{ isCoach ? "只開放勾選的服務。教練只能操作自己的資料。" : "勾選群組可全選，也可以只開放部分服務。" }}
      </p>
      <RangeSelector v-model="selected" :groups="groups" :saving="saving" />
      <p v-if="!creating" class="mt-4 text-sm text-amber-300">
        儲存後會套用到所有具有此角色的會員。其他角色授予的權限會保留，個人設定優先。
      </p>
      <p v-if="!selected.length" class="mt-2 text-sm text-amber-300">這個角色將不提供任何服務。</p>
      <p v-if="notice" role="status" class="mt-4 text-success-200">{{ notice }}</p>
      <p v-if="saveError" role="alert" class="mt-4 text-red-400">{{ saveError }}</p>
      <div class="mt-6 flex flex-wrap items-center gap-4">
        <button :disabled="saving || (!creating && !changed)" @click="savePermissions"
          class="rounded-lg bg-secondary-800 px-6 py-3 font-semibold text-black disabled:opacity-50">
          {{ creating ? "儲存角色" : "儲存權限" }}
        </button>
        <RouterLink to="/admin/users" class="text-secondary-500 hover:underline">前往使用者管理</RouterLink>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import RangeSelector from "./RangeSelector.vue";
import { useRoute, useRouter } from "vue-router";
import { createRole, getRanges, getRoles, updateRole, updateRoleRanges } from "../../api/permission.js";

const route = useRoute();
const router = useRouter();
const code = route.params.name;
const creating = !code;
const isCoach = code === "coach";
const form = reactive({ name: "", cht_name: "", description: "" });
const groups = ref([]);
const selected = ref([]);
const saved = ref([]);
const ready = ref(false);
const saving = ref(false);
const notice = ref("");
const error = ref("");
const saveError = ref("");
const changed = computed(() => saved.value.length !== selected.value.length ||
  saved.value.some((id) => !selected.value.includes(id)));

function applyRanges(role) {
  saved.value = role.ranges.flatMap((group) => group.sub_ranges.map((item) => item.id));
  selected.value = [...saved.value];
}

onMounted(async () => {
  try {
    groups.value = (await getRanges(code)).data;
    if (!creating) {
      const role = (await getRoles()).data.find((item) => item.name === code);
      if (!role || role.locked) {
        error.value = "找不到可編輯的角色。";
        return;
      }
      form.name = role.name;
      form.cht_name = role.cht_name;
      form.description = role.description;
      applyRanges(role);
    }
    ready.value = true;
  } catch (e) {
    error.value = e.response?.data?.message || "無法讀取權限，請重新整理。";
  }
});

async function persist(action) {
  if (saving.value) return;
  saving.value = true;
  saveError.value = notice.value = "";
  try {
    await action();
  } catch (e) {
    saveError.value = e.response?.data?.message || "儲存失敗，請再試一次。";
  } finally {
    saving.value = false;
  }
}

function saveInfo() {
  if (creating) return savePermissions();
  return persist(async () => {
    await updateRole(form);
    notice.value = "角色資料已更新。";
  });
}

function savePermissions() {
  return persist(async () => {
    if (creating) {
      await createRole({ ...form, ranges: selected.value });
      await router.push("/admin/roles");
    } else {
      const { data } = await updateRoleRanges(code, selected.value);
      applyRanges(data);
      notice.value = "「" + form.cht_name + "」的服務權限已更新。";
    }
  });
}
</script>
