<template>
  <fieldset v-for="group in groups" :key="group.name" :disabled="saving"
    class="mt-4 overflow-hidden rounded-xl border border-primary-700">
    <label class="flex cursor-pointer items-center gap-3 bg-primary-800 px-5 font-bold"
      :class="defaults ? 'py-2.5' : 'py-4'">
      <input type="checkbox" :aria-label="group.cht_name" :checked="count(group) === group.sub_ranges.length"
        :indeterminate="count(group) > 0 && count(group) < group.sub_ranges.length"
        @change="toggleGroup(group, $event.target.checked)" class="size-5 accent-secondary-800" />
      {{ group.cht_name }}
      <span class="ml-auto text-sm text-primary-300">{{ count(group) }} / {{ group.sub_ranges.length }}</span>
    </label>
    <label v-for="item in group.sub_ranges" :key="item.id"
      class="flex cursor-pointer items-start gap-3 border-t border-primary-700 pl-10 pr-4 hover:bg-white/5"
      :class="defaults ? 'py-2' : 'py-4'">
      <input type="checkbox" :value="item.id" v-model="selected" :aria-label="item.cht_name"
        class="mt-0.5 size-5 shrink-0 accent-secondary-800" />
      <span>
        {{ item.cht_name }}
        <span v-if="defaults && defaults.includes(item.id) !== selected.includes(item.id)" class="ml-1 text-sm text-secondary-500">
          {{ selected.includes(item.id) ? "個人加開" : "個人停用" }}
        </span>
        <span class="block text-sm text-primary-300">{{ item.hint }}</span>
      </span>
    </label>
  </fieldset>
</template>

<script setup>
defineProps({ groups: Array, saving: Boolean, defaults: Array });
const selected = defineModel({ type: Array, required: true });
const count = (group) => group.sub_ranges.filter((item) => selected.value.includes(item.id)).length;

function toggleGroup(group, checked) {
  const ids = group.sub_ranges.map((item) => item.id);
  selected.value = checked ? [...new Set([...selected.value, ...ids])] : selected.value.filter((id) => !ids.includes(id));
}
</script>
