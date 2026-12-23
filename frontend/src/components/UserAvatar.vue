<template>
  <span class="user-avatar" :style="{ '--avatar-size': size + 'px' }" aria-hidden="true">
    <img v-if="identity?.avatar" :src="identity.avatar" alt="">
    <template v-else-if="identity?.initial">{{ Array.from(identity.nickname)[0] }}</template>
    <AppIcon v-else :name="identity?.icon || 'user'" :size="Math.round(size * .56)" />
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { identityOf } from '../stores/profileStore'

const props = defineProps({ accountKey: String, size: { type: Number, default: 24 } })
const identity = computed(() => identityOf(props.accountKey))
</script>

<style scoped>
.user-avatar {
  display:inline-grid; place-items:center; flex:none; vertical-align:middle; overflow:hidden;
  width:var(--avatar-size); height:var(--avatar-size); border-radius:50%;
  background:var(--tint); color:var(--accent); font:700 calc(var(--avatar-size) * .46)/1 var(--serif);
}
.user-avatar img {display:block; width:100%; height:100%; object-fit:cover; border-radius:inherit}
</style>
