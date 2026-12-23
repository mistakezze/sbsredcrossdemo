<template>
  <dialog ref="dialog" aria-labelledby="editor-title" @close="emit('close')">
    <form @submit.prevent="submit" autocomplete="off">
      <header>
        <h2 id="editor-title">编辑个人资料</h2>
        <button type="button" aria-label="关闭" @click="dialog.close()"><AppIcon name="x" size="20" /></button>
      </header>
      <div class="body">
        <div class="photo">
          <div class="preview">
            <img v-if="draft.avatar" :src="draft.avatar" alt="头像预览">
            <span v-else-if="currentUser.simulated">{{ Array.from(draft.nickname)[0] }}</span>
            <AppIcon v-else :name="currentUser.icon" size="34" />
          </div>
          <div>
            <input ref="picker" type="file" hidden accept="image/jpeg,image/png,image/webp" @change="choosePhoto">
            <div class="tools">
              <button type="button" :disabled="busy" @click="picker.click()">
                <AppIcon name="camera" size="17" />{{ busy ? '处理中…' : '更换头像' }}
              </button>
              <button v-if="draft.avatar" type="button" :disabled="busy" @click="draft.avatar = ''; error = ''">移除头像</button>
            </div>
            <p>支持 JPG、PNG、WebP，最大 8 MB</p>
          </div>
        </div>
        <div class="fields">
          <label>昵称<span>必填</span>
            <input v-model.trim="draft.nickname" name="nickname" required maxlength="20" placeholder="请输入昵称">
          </label>
          <label>{{ currentUser.key === 'venue' ? '联系人' : '姓名' }}
            <input v-model.trim="draft.name" name="name" maxlength="40" placeholder="选填">
          </label>
          <label>手机号码
            <input v-model.trim="draft.phone" name="phone" type="tel" maxlength="16" placeholder="11 位手机号">
          </label>
          <label>电子邮箱
            <input v-model.trim="draft.email" name="email" type="email" maxlength="120" placeholder="name@example.com">
          </label>
          <label>常住地
            <input v-model.trim="draft.district" name="district" maxlength="32" placeholder="城市或区县">
          </label>
          <label>职业
            <input v-model.trim="draft.occupation" name="occupation" maxlength="24" placeholder="选填">
          </label>
          <div class="wide">
            生日
            <div class="date">
              <select v-model="draft.month" aria-label="生日月份" @change="adjustDay">
                <option :value="0">不填写</option>
                <option v-for="m in 12" :key="m" :value="m">{{ m }} 月</option>
              </select>
              <select v-model="draft.day" aria-label="生日日期" :disabled="!draft.month">
                <option v-if="!draft.month" :value="0">日</option>
                <option v-for="d in days" :key="d" :value="d">{{ d }} 日</option>
              </select>
            </div>
          </div>
          <label class="wide">个人简介<span>{{ draft.bio.length }} / 100</span>
            <textarea v-model.trim="draft.bio" name="bio" maxlength="100" rows="2" placeholder="写几句关于自己的话"></textarea>
          </label>
          <details class="wide contact-defaults" :open="!!(profile.emergencyContact || profile.emergencyPhone)">
            <summary>活动紧急联系人（选填）</summary>
            <p>报名时会自动填入，单次修改不会更改这里的资料。</p>
            <div class="fields">
              <label>紧急联系人
                <input v-model.trim="draft.emergencyContact" name="emergencyContact" maxlength="40" placeholder="姓名与关系">
              </label>
              <label>紧急联系电话
                <input v-model.trim="draft.emergencyPhone" name="emergencyPhone" type="tel" maxlength="24" placeholder="联系电话">
              </label>
            </div>
          </details>
        </div>
        <p class="privacy">头像和昵称会同步到以往和今后的评论、评价与发布记录。资料仅保存在此浏览器，使用同一演示账号的人也能查看，请勿填写敏感信息。</p>
        <button v-if="hasChanges" type="button" class="reset" @click="restore">恢复演示资料</button>
      </div>
      <footer>
        <p v-if="error" role="alert">{{ error }}</p>
        <button type="button" @click="dialog.close()">取消</button>
        <button type="submit" :disabled="busy">保存修改</button>
      </footer>
    </form>
  </dialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useUserStore } from '../stores/userStore'
import { useProfileStore } from '../stores/profileStore'

const emit = defineEmits(['close', 'saved'])
const { currentUser } = useUserStore()
const { profile, saveProfile, resetProfile, hasChanges } = useProfileStore()
const draft = reactive({ ...profile.value })
const dialog = ref(null)
const picker = ref(null)
const busy = ref(false)
const error = ref('')
const days = computed(() => [0,31,29,31,30,31,30,31,31,30,31,30,31][draft.month])
onMounted(() => dialog.value.showModal())

function adjustDay() {
  draft.day = Math.min(draft.day || 1, days.value)
}

async function choosePhoto(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    error.value = '请选择 8 MB 以内的 JPG、PNG 或 WebP 图片。'
    return
  }
  error.value = ''
  busy.value = true
  try {
    const image = await createImageBitmap(file)
    try {
      const side = Math.min(image.width, image.height)
      const canvas = document.createElement('canvas')
      const size = Math.min(320, side)
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2,
        side, side, 0, 0, size, size)
      draft.avatar = canvas.toDataURL('image/webp', 0.88)
    } finally {
      image.close()
    }
  } catch {
    error.value = '无法读取这张图片，请换一张试试。'
  } finally {
    busy.value = false
  }
}

function submit() {
  if (busy.value) return
  if (!draft.nickname.trim()) {
    error.value = '请填写昵称。'
    return
  }
  const digits = draft.phone.replace(/[\s-]/g, '')
  if (digits && !/^1\d{10}$/.test(digits)) {
    error.value = '请输入 11 位手机号码，或留空。'
    return
  }
  if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) {
    error.value = '请检查电子邮箱格式。'
    return
  }
  const phone = digits.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1 $2 $3')
  if (saveProfile({ ...draft, phone })) emit('saved', '个人资料已保存在此浏览器')
  else error.value = '保存失败，请检查浏览器存储权限和可用空间。'
}

function restore() {
  if (!window.confirm('确定清除这个账号在此浏览器保存的个人资料和头像吗？打卡记录将保留。')) return
  if (resetProfile()) emit('saved', '已恢复演示资料')
  else error.value = '恢复失败，请检查浏览器存储权限。'
}
</script>

<style scoped>
:global(body:has(dialog[open])) {overflow:hidden}
dialog {width:min(568px,94vw); max-width:none; max-height:none; margin:auto; padding:0; border:1px solid var(--line); border-radius:20px; background:var(--paper); color:var(--ink); box-shadow:0 22px 84px #190a0533}
dialog::backdrop {background:rgb(26 15 12 / 47%); backdrop-filter:blur(4px)}
form {--pad:clamp(17px,4vw,28px); display:flex; flex-direction:column; max-height:92dvh; margin:0}
header,footer,.photo,.tools,button {display:flex; align-items:center; gap:12px}
header {justify-content:space-between; border-bottom:1px solid var(--line); padding:14px var(--pad)}
h2 {font:800 23px/1.4 var(--serif); margin:0}
button {cursor:pointer; background:none; border:0; color:var(--accent); box-shadow:none; font-family:inherit; font-size:14px; font-weight:600; min-height:36px; gap:6px; padding:0; justify-content:center}
button:hover {text-decoration:underline}
button:disabled {opacity:.55; cursor:wait}
header button {width:36px; border-radius:50%; background:var(--soft); color:var(--muted)}
.body {overflow:auto; overscroll-behavior:contain; padding:20px var(--pad)}
.photo {gap:18px; margin:0 0 20px; padding:14px 18px; border-radius:14px; background:var(--soft)}
.preview {display:grid; place-items:center; flex:none; width:68px; height:68px; border-radius:50%; overflow:hidden; color:var(--accent); background:var(--paper); box-shadow:0 0 0 2px var(--paper); font:700 28px var(--serif)}
.preview img {width:100%; height:100%; object-fit:cover}
.tools {flex-wrap:wrap; row-gap:0}
.tools button+button {color:var(--muted); font-size:13px; font-weight:400}
p {font-size:13px; line-height:1.65; color:var(--muted); margin:0}
.fields,.date {display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:15px 18px; color:var(--ink); font-size:14px; font-weight:600}
.wide {grid-column:1/-1}
.contact-defaults {border-top:1px solid var(--line); padding-top:12px}
.contact-defaults summary {cursor:pointer; color:var(--accent); padding:5px 0}
.contact-defaults p {margin:3px 0 12px; font-weight:400}
label span {float:right; font-size:12px; font-weight:400; color:var(--muted)}
input:not([hidden]),select,textarea {display:block; margin:6px 0 0; padding:10px 12px; background:var(--canvas); border:1px solid var(--line); border-radius:9px; width:100%; min-width:0; color:var(--ink); font:inherit; font-weight:400; font-size:15px; line-height:1.45; box-shadow:none}
textarea {resize:vertical; min-height:70px}
.privacy {margin-top:14px}
.reset {font-size:13px}
footer {padding:14px var(--pad); border-top:1px solid var(--line); flex-wrap:wrap; justify-content:flex-end}
footer p {width:100%; color:var(--accent)}
footer button {padding:10px 24px; min-height:42px; border:1px solid var(--line); border-radius:9px; color:var(--muted)}
footer button[type=submit] {background:var(--jujube); color:white}
footer button:hover {filter:brightness(1.1); text-decoration:none}
@media(max-width:540px){
  .fields {grid-template-columns:minmax(0,1fr)}
  input:not([hidden]),select,textarea {font-size:16px}
  .photo {padding:10px; gap:12px}
  .preview {width:56px; height:56px}
  .photo p {font-size:12px}
  footer button {flex:1; padding:10px}
}
@media(prefers-reduced-motion:no-preference){
  dialog[open] {animation:enter .24s var(--ease-out)}
  @keyframes enter {from{opacity:0; transform:translateY(10px)}}
}
</style>
