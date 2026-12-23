<template>
  <div class="contact-hint">
    <span>{{ hint }}</span>
    <button v-if="different" type="button" @click="$emit('fill', enrollmentContact)">使用个人资料</button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useProfileStore } from '../stores/profileStore'

const props = defineProps({ form: { type: Object, required: true } })
defineEmits(['fill'])
const { enrollmentContact } = useProfileStore()
const different = computed(() => Object.entries(enrollmentContact.value)
  .some(([key, value]) => props.form[key] !== value))
const hint = computed(() => !different.value && Object.keys(enrollmentContact.value).length
  ? '已带入个人资料，修改仅对本次报名生效。'
  : '修改仅对本次报名生效。')
</script>

<style scoped>
.contact-hint {display:flex; align-items:center; justify-content:space-between; min-height:32px; gap:8px; flex-wrap:wrap; font-size:13px; line-height:1.6; color:var(--muted)}
.contact-hint button {padding:5px 10px; border-radius:8px; border:0; box-shadow:none; background:var(--tint); color:var(--accent); font-size:13px; font-weight:600; cursor:pointer}
.contact-hint button:hover {text-decoration:underline}
</style>
