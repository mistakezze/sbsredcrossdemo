<template>
  <span class="user-signature">
    <UserAvatar :account-key="accountKey" :size="size" />
    <span class="signature-name">{{ nicknameOf(accountKey, fallback) }}</span>
  </span>
</template>

<script setup>
import UserAvatar from './UserAvatar.vue'
import { nicknameOf } from '../stores/profileStore'

defineProps({ accountKey: String, fallback: String, size: { type: Number, default: 20 } })
</script>

<style scoped>
.user-signature {display:inline-flex; gap:6px; align-items:center; vertical-align:middle; max-width:100%; min-width:0}
.signature-name {min-width:0; overflow-wrap:anywhere; white-space:normal}
</style>
