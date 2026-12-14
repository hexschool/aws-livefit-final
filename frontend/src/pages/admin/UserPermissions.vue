<template>
  <dialog ref="dialog" @close="$emit('close')" @cancel="saving && $event.preventDefault()"
    aria-labelledby="personal-title" class="m-auto max-h-[92dvh] w-[min(36rem,94vw)] rounded-2xl border border-primary-600 bg-primary-900 text-white backdrop:bg-black/75">
    <form @submit.prevent="save">
      <div class="px-5 pt-4">
        <h3 id="personal-title" class="text-2xl font-bold">個人權限</h3>
        <p class="mt-2 break-all">{{ user.name }} · {{ user.email }}</p>
        <p class="mt-1 text-sm text-primary-300">目前角色　{{ user.roles.map((name) => labels[name]).join("、") }}</p>
        <template v-if="ready">
          <p class="mt-3 text-sm">勾選即開放，取消即停用。只影響這位會員，會員中心永遠保留。</p>
          <p v-if="!canCoach" class="mt-3 text-sm text-amber-300">要開放教練服務，請先到「編輯角色」指派教練或具備教練服務的角色。</p>
          <RangeSelector v-model="selected" :groups="groups" :saving="saving" :defaults="defaults" />
        </template>
        <p v-else-if="!error" class="mt-4" role="status">讀取中…</p>
      </div>
      <div class="sticky bottom-0 mt-4 border-t border-primary-700 bg-primary-900 p-4">
        <p v-if="error" class="mb-3 text-red-400" role="alert">{{ error }}</p>
        <div class="flex flex-wrap items-center justify-end gap-3 text-sm">
          <button v-if="ready" type="button" class="mr-auto text-secondary-500 hover:underline"
            :disabled="saving" @click="restore">恢復角色預設</button>
          <button type="button" @click="dialog.close()" :disabled="saving">取消</button>
          <button class="rounded-lg bg-secondary-800 px-4 py-2 font-bold text-black disabled:opacity-50"
            :disabled="saving || !ready || !changed">儲存個人權限</button>
        </div>
      </div>
    </form>
  </dialog>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { getUserPermissions, updateUserRanges } from "../../api/permission.js";
import RangeSelector from "./RangeSelector.vue";

const props = defineProps({ user: Object, labels: Object });
const emit = defineEmits(["close", "saved"]);
const dialog = ref(null);
const ready = ref(false);
const canCoach = ref(false);
const groups = ref([]);
const selected = ref([]);
const defaults = ref([]);
const original = ref([]);
const saving = ref(false);
const error = ref("");
const resetting = ref(false);
const changed = computed(() => resetting.value || original.value.length !== selected.value.length ||
  original.value.some((id) => !selected.value.includes(id)));

function restore() {
  selected.value = [...defaults.value];
  resetting.value = Boolean(props.user.customized);
}

onMounted(async () => {
  dialog.value.showModal();
  try {
    const { data } = await getUserPermissions(props.user.id);
    groups.value = data.choices;
    canCoach.value = groups.value.some((group) => group.name === "coach_system");
    const editable = groups.value.flatMap((group) => group.sub_ranges.map((item) => item.id));
    const ids = (ranges) => ranges.flatMap((group) => group.sub_ranges.map((item) => item.id)).filter((id) => editable.includes(id));
    defaults.value = ids(data.defaults);
    original.value = ids(data.ranges);
    selected.value = [...original.value];
    ready.value = true;
  } catch (e) {
    error.value = e.response?.data?.message || "無法讀取個人權限，請重新整理。";
  }
});

async function save() {
  if (!ready.value || saving.value || !changed.value) return;
  saving.value = true;
  error.value = "";
  try {
    const { data } = await updateUserRanges(props.user.id, selected.value);
    emit("saved", data);
    dialog.value.close();
  } catch (e) {
    error.value = e.response?.data?.message || "個人權限未儲存，請再試一次。";
  } finally {
    saving.value = false;
  }
}
</script>
