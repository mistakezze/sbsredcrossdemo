<template>
  <div class="act-page">
    <!-- ==============================
         头部
         ============================== -->
    <header v-if="!isMobile" class="pc-act-header trip-banner">
      <div class="pc-header-text">
        <h1 class="pc-header-title trip-title"><GuideArt class="portal-art" name="calendar" />红十字活动</h1>
        <p class="pc-header-desc">查找急救培训、志愿服务和公益筹款活动。</p>
      </div>
      <div class="pc-header-right">
        <div class="pc-header-stats">
          <div class="pc-stat">
            <span class="pc-stat-num">{{ statusCount.upcoming }}</span>
            <span class="pc-stat-label">即将开始</span>
          </div>
          <div class="pc-stat">
            <span class="pc-stat-num">{{ statusCount.ongoing }}</span>
            <span class="pc-stat-label">进行中</span>
          </div>
          <div class="pc-stat">
            <span class="pc-stat-num">{{ statusCount.ended }}</span>
            <span class="pc-stat-label">已结束</span>
          </div>
        </div>
        <button v-if="can('publishActivity')" class="pc-btn-publish" @click="openCreate">
          <AppIcon name="plus" size="15" /> 提交活动
        </button>
      </div>
    </header>

    <header v-else class="m-act-header trip-banner">
      <h1 class="m-header-title trip-title"><GuideArt class="portal-art" name="calendar" />红十字活动</h1>
      <p class="m-header-desc">查找急救培训、志愿服务和公益筹款活动。</p>
      <div class="m-header-stats">
        <div class="m-stat">
          <span class="m-stat-num">{{ statusCount.upcoming }}</span>
          <span class="m-stat-label">即将开始</span>
        </div>
        <div class="m-stat">
          <span class="m-stat-num">{{ statusCount.ongoing }}</span>
          <span class="m-stat-label">进行中</span>
        </div>
        <div class="m-stat">
          <span class="m-stat-num">{{ statusCount.ended }}</span>
          <span class="m-stat-label">已结束</span>
        </div>
      </div>
      <button v-if="can('publishActivity')" class="m-btn-publish" @click="openCreate">
        <AppIcon name="plus" size="15" /> 提交活动
      </button>
    </header>

    <section v-if="myReviewActivities.length" class="activity-review-strip">
      <div class="activity-review-strip-head">
        <span class="activity-review-strip-icon"><AppIcon name="clock" size="15" /></span>
        <div>
          <strong>我的活动申请</strong>
          <small>审核通过后会自动出现在公开活动列表中</small>
        </div>
        <span class="activity-review-strip-count">{{ myReviewActivities.length }}</span>
      </div>
      <div class="activity-review-strip-list">
        <article v-for="activity in myReviewActivities" :key="activity.id" class="activity-review-strip-item">
          <span
            class="activity-review-state"
            :style="{
              color: ACTIVITY_REVIEW_STATUS[reviewStatusOf(activity)].color,
              background: ACTIVITY_REVIEW_STATUS[reviewStatusOf(activity)].color + '16'
            }"
          >
            <AppIcon :name="ACTIVITY_REVIEW_STATUS[reviewStatusOf(activity)].icon" size="11" />
            {{ ACTIVITY_REVIEW_STATUS[reviewStatusOf(activity)].label }}
          </span>
          <div>
            <strong>{{ activity.title }}</strong>
            <span>{{ activity.venue }} · {{ formatActivityTime(activity.startTime) }}</span>
            <small v-if="activity.reviewNote">审核意见：{{ activity.reviewNote }}</small>
            <button class="roster-trigger" aria-haspopup="dialog" @click="rosterId = activity.id">
              <AppIcon name="users" size="16" />报名名单
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- ==============================
         算法推荐
         ============================== -->
    <section v-if="recommendations.length" class="reco-section" :class="{ 'is-mobile': isMobile }">
      <div class="reco-head">
        <div class="reco-head-left">
          <span class="reco-title"><AppIcon name="compass" size="15" /> 为你推荐</span>
          <UserSignature class="reco-badge" :account-key="currentRoleKey" :size="18" />
        </div>
      </div>

      <div class="reco-list" :class="{ 'is-mobile': isMobile }">
        <button
          v-for="item in recommendations"
          :key="item.activity.id"
          class="reco-card"
          @click="openDetail(item.activity)"
        >
          <div class="reco-card-top">
            <span class="reco-type">
              <AppIcon :name="typeOf(item.activity.type).icon" size="12" />
              {{ typeOf(item.activity.type).label }}
            </span>
            <span class="reco-score">匹配 {{ item.score }}</span>
          </div>
          <h4 class="reco-name">{{ item.activity.title }}</h4>
          <div class="reco-venue"><AppIcon name="pin" size="12" /> {{ item.activity.venue }}</div>
          <div class="reco-reasons">
            <span v-for="(r, i) in item.reasons" :key="i" class="reco-reason">{{ r }}</span>
          </div>
          <div class="reco-foot">
            <span class="reco-when">{{ timeHintOf(item.activity) }}</span>
            <span class="reco-seats">
              {{ enrolledCount(item.activity.id) }}/{{ item.activity.capacity }} 人
            </span>
          </div>
        </button>
      </div>

      <details class="reco-details">
        <summary>推荐依据</summary>
        <p>{{ recoFormula }}</p>
        <p v-if="isColdStart" class="reco-model-note">
                <AppIcon name="clock" size="13" /> 你还没有报名或评价记录，先按「近期热门 + 即将开始 + 往期口碑」为你推荐，
                同类活动最多出现 2 场；参与或评价一场活动后会自动切换为个性化推荐。
              </p>
              <p v-else-if="recoSignals.userCF || recoSignals.latent" class="reco-model-note">
                <span v-if="recoSignals.userCF">
                  <AppIcon name="users" size="12" /> UserCF：{{ recoModels.userCF.neighborCount }} 位最近邻居（{{ neighborSummary }}）
                </span>
                <span v-if="recoSignals.userCF && recoSignals.latent"> · </span>
                <span v-if="recoSignals.latent">
                  <AppIcon name="calculator" size="12" /> 低秩：{{ recoModels.latent.userCount }} 位访客 × {{ typeCount }} 个活动类型，秩 k={{ recoModels.latent.rank }}，RMSE {{ recoModels.latent.rmse }}
                </span>
              </p>
      </details>
    </section>

    <!-- ==============================
         筛选
         ============================== -->
    <div class="act-filters" :class="{ 'is-mobile': isMobile }">
      <div class="filter-group">
        <span class="filter-label">状态</span>
        <button v-if="can('publishActivity')" class="filter-chip" :class="{active: mineOnly}"
          :aria-pressed="mineOnly" @click="mineOnly = !mineOnly">我发布的</button>
        <button
          v-for="s in statusFilters"
          :key="s.key"
          class="filter-chip"
          :class="{ active: activeStatus === s.key }"
          :aria-pressed="activeStatus === s.key"
          @click="activeStatus = s.key"
        >{{ s.label }}</button>
      </div>
      <div class="filter-group">
        <span class="filter-label">类型</span>
        <button
          v-for="t in typeFilters"
          :key="t.key"
          class="filter-chip"
          :class="{ active: activeType === t.key }"
          :aria-pressed="activeType === t.key"
          @click="activeType = t.key"
        ><AppIcon :name="t.icon" size="13" /> {{ t.label }}</button>
      </div>
    </div>

    <!-- ==============================
         活动列表
         ============================== -->
    <div class="act-list" :class="isMobile ? 'is-mobile' : 'is-pc'">
      <article
        v-for="act in filteredActivities"
        :key="act.id"
        class="act-card"
        :class="{ 'is-ended': statusOf(act) === 'ended' }"
      >
        <button class="act-card-body" @click="openDetail(act)">
          <div class="act-card-top">
            <span class="act-type">
              <AppIcon :name="typeOf(act.type).icon" size="11" /> {{ typeOf(act.type).label }}
            </span>
            <span
              class="act-status"
              :style="{ color: STATUS_META[statusOf(act)].color, background: STATUS_META[statusOf(act)].color + '16' }"
            >{{ STATUS_META[statusOf(act)].label }}</span>
          </div>

          <h3 class="act-title">{{ act.title }}</h3>

          <div class="act-meta">
            <span class="act-meta-item"><AppIcon name="clock" size="12" /> {{ formatActivityTime(act.startTime) }}</span>
            <span class="act-meta-item"><AppIcon name="pin" size="12" /> {{ act.venue }}</span>
          </div>

          <p class="act-desc">{{ act.desc }}</p>

          <div class="act-seats">
            <div class="seats-track">
              <span
                class="seats-fill"
                :style="{ width: fillPercent(act) + '%', background: statusOf(act) === 'ended' ? 'var(--muted)' : 'var(--action)' }"
              ></span>
            </div>
            <span class="seats-text">{{ enrolledCount(act.id) }}/{{ act.capacity }}</span>
          </div>

          <div class="act-card-foot">
            <span v-if="statsOf(act.id).count" class="act-rating">
              <AppIcon name="starFill" size="12" /> {{ statsOf(act.id).avg.toFixed(1) }}
              <i>({{ statsOf(act.id).count }})</i>
            </span>
            <span v-else class="act-rating is-empty">暂无评价</span>

            <span v-if="isEnrolled(act.id, currentRoleKey)" class="act-tag-joined">
              <AppIcon name="check" size="12" /> 已报名
            </span>
            <span v-else-if="timeHintOf(act)" class="act-tag-hint">{{ timeHintOf(act) }}</span>
          </div>
        </button>
        <button v-if="canViewRoster(act.id)" class="roster-trigger" aria-haspopup="dialog" @click="rosterId = act.id">
          <AppIcon name="users" size="16" />报名名单
        </button>
      </article>

      <div v-if="!filteredActivities.length" class="act-empty">
        没有符合条件的活动
      </div>
    </div>

    <EnrollmentRoster v-if="rosterId" :activity-id="rosterId" @close="rosterId = null" />
    <AttendanceTicket
      v-if="ticketActivityId"
      :activity-id="ticketActivityId"
      @close="ticketActivityId = null"
    />
    <!-- ==============================
         活动详情弹窗
         ============================== -->
    <transition name="fade">
      <div v-if="detailAct" class="act-overlay" @click.self="closeDetail">
        <div class="act-modal" :class="{ 'is-mobile': isMobile }">
          <div class="act-modal-banner">
            <div class="banner-top">
              <span class="banner-type">
                <AppIcon :name="typeOf(detailAct.type).icon" size="12" />
                {{ typeOf(detailAct.type).label }}
              </span>
              <button class="banner-close" aria-label="关闭活动详情" @click="closeDetail">
                <AppIcon name="x" size="18" />
              </button>
            </div>
            <h2 class="banner-title">{{ detailAct.title }}</h2>
            <div class="banner-meta">
              {{ STATUS_META[statusOf(detailAct)].label }} · {{ timeHintOf(detailAct) }}
            </div>
          </div>

          <div class="act-modal-body">
            <div class="detail-info">
              <div class="detail-info-row">
                <span class="detail-icon"><AppIcon name="clock" size="15" /></span>
                <div>
                  <div class="detail-label">活动时间</div>
                  <div class="detail-value">
                    {{ formatActivityTime(detailAct.startTime) }} — {{ formatActivityTime(detailAct.endTime) }}
                  </div>
                </div>
              </div>
              <div class="detail-info-row">
                <span class="detail-icon"><AppIcon name="pin" size="15" /></span>
                <div>
                  <div class="detail-label">活动地点</div>
                  <div class="detail-value">{{ detailAct.venue }}</div>
                </div>
              </div>
              <div class="detail-info-row">
                <span class="detail-icon"><AppIcon name="users" size="15" /></span>
                <div>
                  <div class="detail-label">报名名额</div>
                  <div class="detail-value">
                    {{ enrolledCount(detailAct.id) }} / {{ detailAct.capacity }} 人
                    <span v-if="enrolledCount(detailAct.id) >= detailAct.capacity" class="detail-full">已满</span>
                  </div>
                  <button v-if="canViewRoster(detailAct.id)" class="roster-trigger" aria-haspopup="dialog" @click="rosterId = detailAct.id">
                    <AppIcon name="users" size="16" />报名名单
                  </button>
                </div>
              </div>
              <div class="detail-info-row">
                <span class="detail-icon"><AppIcon name="building" size="15" /></span>
                <div>
                  <div class="detail-label">发布方</div>
                  <div class="detail-value"><UserSignature :account-key="detailAct.organizerRole" :fallback="detailAct.organizerName" /></div>
                </div>
              </div>
            </div>

            <section
              v-if="myEnrollment"
              class="attendance-card"
              :class="{ 'is-checked': myEnrollment.checkedInAt }"
            >
              <div class="attendance-card-head">
                <span class="attendance-card-icon">
                  <AppIcon :name="myEnrollment.checkedInAt ? 'check' : 'ticket'" size="17" />
                </span>
                <div class="attendance-card-copy">
                  <strong>{{ myEnrollment.checkedInAt ? '已签到' : '已报名 · 待签到' }}</strong>
                  <p v-if="myEnrollment.checkedInAt">
                    {{ dateTime(myEnrollment.checkedInAt) }} · {{ checkInMethodLabel(myEnrollment.checkInMethod) }}
                  </p>
                  <p v-else-if="statusOf(detailAct) === 'ongoing'">活动进行中，请向工作人员出示签到码完成签到。</p>
                  <p v-else-if="statusOf(detailAct) === 'upcoming'">已报名成功，可提前查看签到码，活动开始后凭码签到。</p>
                  <p v-else>活动已结束，本场未签到。</p>
                </div>
              </div>
              <button
                type="button"
                class="ticket-open"
                data-testid="show-ticket"
                @click="openTicket(detailAct.id)"
              >
                <AppIcon name="ticket" size="15" />
                {{ myEnrollment.checkedInAt ? '查看签到码' : '出示签到码' }}
              </button>
            </section>
            <p v-if="detailError" class="detail-error" role="alert">
              <AppIcon name="alert" size="14" /> {{ detailError }}
            </p>

            <p class="detail-desc">{{ detailAct.desc }}</p>

            <section v-if="showEnrollForm" ref="enrollPanel" class="enroll-panel">
              <div class="enroll-panel-head">
                <div>
                  <span class="enroll-eyebrow">报名信息</span>
                  <h3>确认你的参与安排</h3>
                </div>
                <span class="enroll-step">01 / 02</span>
              </div>
              <EnrollmentDefaults :form="enrollForm" @fill="Object.assign(enrollForm, $event)" />
              <div class="enroll-grid">
                <label class="field"><span class="field-label">真实姓名 <b>*</b></span><input v-model.trim="enrollForm.fullName" class="field-input" autocomplete="name" placeholder="请输入姓名" /></label>
                <label class="field">
                  <span class="field-label">手机号码 <b>*</b></span>
                  <input v-model.trim="enrollForm.phone" class="field-input" :class="{ 'field-input-invalid': phoneLengthInvalid }" inputmode="numeric" autocomplete="tel" maxlength="11" aria-describedby="enroll-phone-hint" placeholder="请输入 11 位手机号" />
                  <small v-if="phoneLengthInvalid" id="enroll-phone-hint" class="enroll-field-error" role="alert">电话号码应为 11 位数字，请确认是否输入错误的电话号码。</small>
                </label>
                <label class="field"><span class="field-label">紧急联系人</span><input v-model.trim="enrollForm.emergencyContact" class="field-input" placeholder="姓名与关系" /></label>
                <label class="field"><span class="field-label">紧急联系电话</span><input v-model.trim="enrollForm.emergencyPhone" class="field-input" inputmode="tel" placeholder="选填" /></label>
              </div>
              <label class="field"><span class="field-label">参与备注</span><textarea v-model.trim="enrollForm.notes" class="field-textarea" rows="2" placeholder="可填写无障碍需求、饮食情况或其他需要我们提前知道的信息"></textarea></label>
              <div class="consent-card">
                <div class="consent-card-head"><span><AppIcon name="shield" size="14" /> 参与活动同意须知</span><small>{{ consentRead ? '已完成阅读' : '请阅读到底部' }}</small></div>
                <div ref="consentBody" class="consent-body" @scroll="onConsentScroll">
                  <p><strong>一、活动性质</strong><br />本活动为公益文化与公共服务活动，报名成功仅代表获得参与资格，具体安排以主办方最终通知为准。</p>
                  <p><strong>二、信息使用</strong><br />你提交的姓名、手机号及紧急联系人信息仅用于报名核验、活动通知和现场安全联络。活动结束后，主办方将按照内部信息管理要求处理。</p>
                  <p><strong>三、参与责任</strong><br />请如实填写个人信息，按活动要求准时到场并遵守现场秩序。如身体状况、过敏史或其他情况可能影响参与，请在备注中提前说明。</p>
                  <p><strong>四、取消与变更</strong><br />如无法参加，请尽早取消报名。因天气、场地或公共安全等原因需要调整时，主办方将通过报名手机号通知。</p>
                  <p><strong>五、风险提示</strong><br />参加者应根据自身健康状况作出判断，并听从现场工作人员安排。未成年人参加时，应由监护人陪同或按主办方要求提交监护人同意。</p>
                  <p><strong>六、确认</strong><br />提交报名即表示你已完整阅读并理解以上内容，同意遵守活动规则，并授权主办方按上述范围使用报名信息。</p>
                </div>
                <label class="consent-check"><input v-model="consentChecked" type="checkbox" :disabled="!consentRead" /> <span>我已完整阅读并同意《参与活动同意须知》</span></label>
              </div>
              <p v-if="enrollError" class="form-error"><AppIcon name="alert" size="14" /> {{ enrollError }}</p>
            </section>

            <div v-if="detailAct.highlights && detailAct.highlights.length" class="detail-highlights">
              <span v-for="h in detailAct.highlights" :key="h" class="detail-highlight">{{ h }}</span>
            </div>

            <!-- 活动评级 -->
            <div class="act-reviews">
              <div class="reviews-head">
                <span class="reviews-title"><AppIcon name="starFill" size="14" /> 活动评级</span>
                <div class="reviews-summary">
                  <StarRating :model-value="detailStats.avg" readonly size="small" />
                  <span class="reviews-avg">
                    {{ detailStats.count ? detailStats.avg.toFixed(1) + ' 分 · ' + detailStats.count + ' 人评价' : '暂无评价' }}
                  </span>
                </div>
              </div>

              <!-- 写评价 -->
              <div v-if="can('review') && canReview(detailAct.id, currentRoleKey)" class="review-form">
                <div class="review-form-head">
                  <span class="review-form-label">我的评分</span>
                  <StarRating v-model="draftRating" size="normal" />
                  <span v-if="draftRating" class="review-form-score">{{ draftRating }} 分</span>
                </div>
                <textarea
                  v-model="draftContent"
                  class="review-textarea"
                  rows="3"
                  placeholder="说说这次活动的体验，帮其他人做判断..."
                ></textarea>
                <p class="review-rule">只有已报名并完成签到，且活动已结束的用户可以评价。</p>
                <p v-if="reviewError" class="review-error" role="alert">{{ reviewError }}</p>
                <button class="review-submit" :disabled="!draftRating" @click="submitReview">
                  {{ draftRating ? '发布评级' : '请先选择星级' }}
                </button>
              </div>

              <div v-else-if="myReview" class="review-mine-tip">
                <UserAvatar class="mine-avatar" :account-key="currentRoleKey" />
                <span>{{ nicknameOf(currentRoleKey) }} 已给出 <strong>{{ myReview.rating }} 星</strong> 评级</span>
              </div>

              <div v-else-if="!can('review')" class="review-lock-tip">
                <AppIcon name="user" size="14" /> <router-link to="/register">登录</router-link>后可评级
              </div>

              <div v-else-if="reviewLockReason" class="review-lock-tip">
                <AppIcon name="bookmark" size="13" /> {{ reviewLockReason }}
              </div>

              <!-- 评价列表 -->
              <div class="review-list">
                <div v-for="r in detailReviews" :key="r.id" class="review-item">
                  <div class="review-item-head">
                    <UserAvatar class="review-avatar" :account-key="r.roleKey" />
                    <span class="review-user">{{ nicknameOf(r.roleKey, r.userName) }}</span>
                    <small v-if="r.simulated">模拟评价</small>
                    <StarRating :model-value="r.rating" readonly size="small" />
                    <span class="review-time">{{ formatReviewTime(r.timestamp) }}</span>
                    <button v-if="can('moderate')" class="review-del" @click="deleteReview(r.id)">删除</button>
                  </div>
                  <p v-if="r.content" class="review-content">{{ r.content }}</p>
                </div>
                <div v-if="!detailReviews.length" class="review-empty">还没有评级</div>
              </div>
            </div>
          </div>

          <div class="act-modal-footer">
            <button
              v-if="!can('enrollActivity')"
              class="btn-enroll disabled"
              disabled
            >登录后可报名</button>

            <template v-else-if="isEnrolled(detailAct.id, currentRoleKey)">
              <button v-if="myEnrollment?.checkedInAt" class="btn-enroll joined is-locked" disabled>
                <AppIcon name="check" size="14" /> 已签到 · 不可取消
              </button>
              <button v-else class="btn-enroll joined" @click="doCancelEnroll">
                <AppIcon name="check" size="14" /> 已报名 · 取消
              </button>
            </template>

            <template v-else-if="statusOf(detailAct) === 'ended'">
              <button class="btn-enroll disabled" disabled>活动已结束</button>
            </template>

            <template v-else-if="enrolledCount(detailAct.id) >= detailAct.capacity">
              <button class="btn-enroll disabled" disabled>名额已满</button>
            </template>

            <template v-else-if="!showEnrollForm">
              <button class="btn-enroll" @click="openEnrollForm">立即报名</button>
            </template>

            <button v-if="showEnrollForm" class="btn-enroll" :disabled="!canSubmitEnroll" @click="doEnroll">提交报名</button>

            <button v-if="can('moderate')" class="btn-del-act" @click="doDeleteActivity">删除活动</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- ==============================
         发布活动弹窗
         ============================== -->
    <transition name="fade">
      <div v-if="showCreate" class="act-overlay" @click.self="closeCreate">
        <div class="create-modal" :class="{ 'is-mobile': isMobile }">
          <div class="create-head">
            <span class="create-title">提交活动审核</span>
            <button class="banner-close dark" aria-label="关闭活动提交" @click="closeCreate">
              <AppIcon name="x" size="18" />
            </button>
          </div>

          <div class="create-body">
            <label class="field">
              <span class="field-label">活动名称</span>
              <input v-model="form.title" class="field-input" placeholder="例如：周末社区急救培训" />
            </label>

            <div class="field">
              <span class="field-label">活动类型</span>
              <div class="type-picker">
                <button
                  v-for="t in typeFilters.slice(1)"
                  :key="t.key"
                  class="type-option"
                  :class="{ active: form.type === t.key }"
                  :style="form.type === t.key ? { background: t.color, borderColor: t.color } : {}"
                  @click="form.type = t.key"
                ><AppIcon :name="t.icon" size="13" /> {{ t.label }}</button>
              </div>
            </div>

            <label class="field">
              <span class="field-label">活动地点</span>
              <input v-model="form.venue" class="field-input" placeholder="例如：上海市红十字会 · 静安区" />
            </label>

            <div class="field-row">
              <label class="field">
                <span class="field-label">开始时间</span>
                <input v-model="form.start" type="datetime-local" class="field-input" />
              </label>
              <label class="field">
                <span class="field-label">结束时间</span>
                <input v-model="form.end" type="datetime-local" class="field-input" />
              </label>
            </div>

            <label class="field">
              <span class="field-label">报名名额</span>
              <input v-model.number="form.capacity" type="number" min="1" max="999" step="1" class="field-input" />
            </label>

            <label class="field">
              <span class="field-label">活动简介</span>
              <textarea v-model="form.desc" class="field-textarea" rows="3" placeholder="简单介绍活动内容与适合人群..."></textarea>
            </label>

            <div v-if="formError" class="form-error"><AppIcon name="alert" size="14" /> {{ formError }}</div>
          </div>

          <div class="create-footer">
            <button class="btn-cancel" @click="closeCreate">取消</button>
            <button class="btn-submit" @click="submitCreate">提交审核</button>
          </div>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="activityNotice" class="activity-submit-toast" role="status">
        <AppIcon name="check" size="14" />
        {{ activityNotice }}
      </div>
    </transition>
  </div>
</template>

<script setup>
import UserAvatar from '../components/UserAvatar.vue'
import UserSignature from '../components/UserSignature.vue'
import EnrollmentRoster from '../components/EnrollmentRoster.vue'
import AttendanceTicket from '../components/AttendanceTicket.vue'
import { nicknameOf, useProfileStore } from '../stores/profileStore'
import EnrollmentDefaults from '../components/EnrollmentDefaults.vue'
import { ref, computed, nextTick, onBeforeUnmount } from 'vue'
import {
  useActivityStore,
  ACTIVITY_TYPES,
  ACTIVITY_REVIEW_STATUS,
  ACTIVITY_RECO_WEIGHTS,
  ACTIVITY_COLD_START_WEIGHTS,
  STATUS_META,
  activityStatus,
  reviewStatusOf,
  formatActivityTime,
  activityTimeHint,
  formatReviewTime,
  isValidCapacity
} from '../stores/activityStore'
import { useUserStore } from '../stores/userStore'
import { useViewport } from '../composables/useViewport'
import StarRating from '../components/StarRating.vue'
import GuideArt from '../components/GuideArt.vue'

const { isMobile } = useViewport()
const { currentRoleKey, can } = useUserStore()
const { enrollmentContact } = useProfileStore()

const activityStore = useActivityStore()
const {
  activities: allActivities,
  approvedActivities: activities,
  enrollments,
  canViewRoster,
  enrolledCount,
  isEnrolled,
  enroll,
  cancelEnroll,
  reviewsOf,
  statsOf,
  myReviewOf,
  canReview,
  addReview,
  removeReview,
  createActivity,
  removeActivity,
  recommend
} = activityStore

// ==============================
// 响应式时钟：跨过活动开始/结束时间时，自动刷新状态、筛选与评价入口
// ==============================
const now = ref(Date.now())
let clockTimer = null
const refreshNow = () => { now.value = Date.now() }
// 复用 store 现有的 activityStatus / activityTimeHint，同时建立 now 的响应式依赖。
const statusOf = (activity) => {
  now.value
  return activityStatus(activity)
}
const timeHintOf = (activity) => {
  now.value
  return activityTimeHint(activity)
}
clockTimer = window.setInterval(refreshNow, 10000)
document.addEventListener('visibilitychange', refreshNow)
window.addEventListener('focus', refreshNow)

const myReviewActivities = computed(() =>
  allActivities.value
    .filter(activity =>
      activity.organizerRole === currentRoleKey.value &&
      reviewStatusOf(activity) !== 'approved'
    )
    .sort((a, b) => b.createdAt - a.createdAt)
)

// ==============================
// 筛选
// ==============================
const activeStatus = ref('all')
const rosterId = ref(null)
const mineOnly = ref(false)
const activeType = ref('all')

const statusFilters = [
  { key: 'all', label: '全部' },
  { key: 'upcoming', label: '即将开始' },
  { key: 'ongoing', label: '进行中' },
  { key: 'ended', label: '已结束' }
]

const typeFilters = computed(() => [
  { key: 'all', label: '全部类型', icon: 'clipboard', color: '#79636a' },
  ...Object.values(ACTIVITY_TYPES)
])

const typeOf = (key) => ACTIVITY_TYPES[key] || ACTIVITY_TYPES.volunteer

const statusCount = computed(() => {
  const base = { upcoming: 0, ongoing: 0, ended: 0 }
  activities.value.forEach(a => {
    base[statusOf(a)] += 1
  })
  return base
})

const filteredActivities = computed(() => {
  return activities.value
    .filter(a => {
      if (mineOnly.value && a.organizerRole !== currentRoleKey.value) return false
      if (activeStatus.value !== 'all' && statusOf(a) !== activeStatus.value) return false
      if (activeType.value !== 'all' && a.type !== activeType.value) return false
      return true
    })
    .sort((a, b) => {
      // 未结束的按开始时间正序，已结束的按开始时间倒序
      const aEnded = statusOf(a) === 'ended'
      const bEnded = statusOf(b) === 'ended'
      if (aEnded !== bEnded) return aEnded ? 1 : -1
      return aEnded ? b.startTime - a.startTime : a.startTime - b.startTime
    })
})

const recoTimeBucket = computed(() => Math.floor(now.value / 60000))
const recoResult = computed(() => {
  recoTimeBucket.value
  return recommend(currentRoleKey.value, 4)
})
const recommendations = computed(() => recoResult.value.items)
const recoSignals = computed(() => recoResult.value.signals)
const recoModels = computed(() => recoResult.value.models)
const isColdStart = computed(() => recoResult.value.mode === 'cold')
const typeCount = Object.keys(ACTIVITY_TYPES).length

// 脚注只展示相似度最高的 3 位邻居，避免文案过长
const neighborSummary = computed(() =>
  recoModels.value.userCF.neighbors
    .slice(0, 3)
    .map(n => `${n.name} ${n.similarity.toFixed(2)}`)
    .join(' · ')
)

// 权重文案跟随推荐模式：冷启动展示默认策略，个性化展示实际生效的权重
const recoFormula = computed(() => {
  const weights = isColdStart.value ? ACTIVITY_COLD_START_WEIGHTS : ACTIVITY_RECO_WEIGHTS
  const items = [
    ['cf', '协同过滤'],
    ['interest', '兴趣'],
    ['rating', '口碑'],
    ['hot', '热度'],
    ['urgency', '时效']
  ].filter(([key]) => weights[key] > 0 && (key !== 'cf' || recoSignals.value.cf))
    // 按权重从大到小展示，冷启动时首项即为主导因素
    .sort((a, b) => weights[b[0]] - weights[a[0]])

  const total = items.reduce((sum, [key]) => sum + weights[key], 0)
  return items
    .map(([key, label]) => `${label} ${Math.round((weights[key] / total) * 100)}%`)
    .join(' · ')
})

const fillPercent = (act) => {
  if (!act || !act.capacity) return 0
  return Math.min(100, Math.round((enrolledCount(act.id) / act.capacity) * 100))
}


// ==============================
// 详情
// ==============================
const detailAct = ref(null)
const enrollPanel = ref(null)
const draftRating = ref(0)
const draftContent = ref('')
const enrollForm = ref(null)
const showEnrollForm = computed(() => !!enrollForm.value)
const consentRead = ref(false)
const consentChecked = ref(false)
const enrollError = ref('')
const consentBody = ref(null)
const phoneLengthInvalid = computed(() => {
  const phone = enrollForm.value?.phone.trim() || ''
  return phone.length > 0 && !/^1\d{10}$/.test(phone)
})
const canSubmitEnroll = computed(() =>
  showEnrollForm.value && enrollForm.value.fullName.trim().length >= 2 &&
  /^1\d{10}$/.test(enrollForm.value.phone.trim()) && consentRead.value && consentChecked.value
)

const detailStats = computed(() =>
  detailAct.value ? statsOf(detailAct.value.id) : { count: 0, avg: 0, distribution: [] }
)

const detailReviews = computed(() =>
  detailAct.value ? reviewsOf(detailAct.value.id) : []
)

const myReview = computed(() =>
  detailAct.value ? myReviewOf(detailAct.value.id, currentRoleKey.value) : null
)

const myEnrollment = computed(() =>
  detailAct.value
    ? enrollments.value.find(item => item.activityId === detailAct.value.id) || null
    : null
)
const ticketActivityId = ref(null)
const detailError = ref('')
const reviewError = ref('')

const reviewLockReason = computed(() => {
  if (!detailAct.value || myReview.value) return ''
  if (!can('review')) return '登录后可评价活动。'
  if (statusOf(detailAct.value) !== 'ended') return '活动结束后，已报名并完成签到的用户可以评价。'
  if (!myEnrollment.value) return '只有已报名并完成签到的用户才能评价本场活动。'
  if (!myEnrollment.value.checkedInAt) return '你已报名但未完成签到，无法评价本场活动。'
  return '当前暂不可评价本场活动，请稍后重试。'
})

function dateTime(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  })
}

function checkInMethodLabel(method) {
  if (method === 'qr') return '扫码签到'
  if (method === 'manual') return '手动签到'
  if (method === 'simulated') return '模拟签到'
  return '已签到'
}

function openTicket(activityId) {
  detailError.value = ''
  ticketActivityId.value = activityId
}

const openDetail = (act) => {
  detailAct.value = act
  draftRating.value = 0
  draftContent.value = ''
  detailError.value = ''
  reviewError.value = ''
  ticketActivityId.value = null
  document.body.style.overflow = 'hidden'
}

const openEnrollForm = async () => {
  enrollForm.value = {
    fullName: '', phone: '', emergencyContact: '', emergencyPhone: '', notes: '',
    ...enrollmentContact.value
  }
  consentRead.value = false
  consentChecked.value = false
  enrollError.value = ''
  await nextTick()
  enrollPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const closeDetail = () => {
  enrollForm.value = null
  detailAct.value = null
  detailError.value = ''
  reviewError.value = ''
  ticketActivityId.value = null
  document.body.style.overflow = ''
}

const doEnroll = () => {
  if (!detailAct.value || !enrollForm.value || !can('enrollActivity')) return
  if (!enrollForm.value.fullName.trim()) { enrollError.value = '请填写真实姓名'; return }
  if (!/^1\d{10}$/.test(enrollForm.value.phone.trim())) { enrollError.value = '请填写有效的 11 位手机号'; return }
  if (!consentRead.value || !consentChecked.value) { enrollError.value = '请完整阅读并同意参与须知'; return }
  const ok = enroll(detailAct.value.id, currentRoleKey.value, {
    ...enrollForm.value,
    consentedAt: Date.now()
  })
  if (ok) {
    enrollError.value = ''
    enrollForm.value = null
    activityNotice.value = '报名已提交，请留意活动通知'
    window.clearTimeout(activityNoticeTimer)
    activityNoticeTimer = window.setTimeout(() => { activityNotice.value = '' }, 3200)
  } else {
    enrollError.value = '报名未能提交，请确认名额和活动状态'
  }
}

const onConsentScroll = (event) => {
  const el = event.target
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) consentRead.value = true
}

const doCancelEnroll = () => {
  if (!detailAct.value) return
  detailError.value = ''
  if (myEnrollment.value?.checkedInAt) {
    detailError.value = '已签到，报名不可取消。'
    return
  }
  if (myReview.value?.enrollmentId && !window.confirm('删除这条报名记录也会删除关联的模拟评价，是否继续？')) return
  if (!cancelEnroll(detailAct.value.id, currentRoleKey.value)) {
    detailError.value = '取消报名失败，可能已完成签到或活动状态已变化，请刷新后重试。'
  }
}

const submitReview = () => {
  reviewError.value = ''
  if (!detailAct.value) return
  if (!can('review')) {
    reviewError.value = '登录后才能评价活动。'
    return
  }
  if (!draftRating.value) {
    reviewError.value = '请先选择星级。'
    return
  }
  if (!canReview(detailAct.value.id, currentRoleKey.value)) {
    reviewError.value = '只有已报名并完成签到，且活动已结束的用户才能评价。'
    return
  }
  const ok = addReview(detailAct.value.id, {
    roleKey: currentRoleKey.value,
    userName: nicknameOf(currentRoleKey.value),
    rating: draftRating.value,
    content: draftContent.value
  })
  if (!ok) {
    reviewError.value = '评价提交失败，请确认活动已结束、你已报名并完成签到，或稍后重试。'
    return
  }
  draftRating.value = 0
  draftContent.value = ''
  activityNotice.value = '评价已发布'
  window.clearTimeout(activityNoticeTimer)
  activityNoticeTimer = window.setTimeout(() => { activityNotice.value = '' }, 3200)
}

const deleteReview = (id) => {
  if (!can('moderate')) return
  removeReview(id)
}

const doDeleteActivity = () => {
  if (!detailAct.value || !can('moderate')) return
  removeActivity(detailAct.value.id)
  closeDetail()
}

// ==============================
// 发布活动
// ==============================
const showCreate = ref(false)
const formError = ref('')
const activityNotice = ref('')
let activityNoticeTimer = null

const toLocalInput = (ts) => {
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const form = ref({
  title: '',
  type: 'training',
  venue: '',
  start: '',
  end: '',
  capacity: 30,
  desc: ''
})

const resetForm = () => {
  const tomorrow = Date.now() + 86400000
  form.value = {
    title: '',
    type: 'training',
    venue: '',
    start: toLocalInput(tomorrow),
    end: toLocalInput(tomorrow + 3 * 3600000),
    capacity: 30,
    desc: ''
  }
  formError.value = ''
}

const openCreate = () => {
  resetForm()
  showCreate.value = true
  document.body.style.overflow = 'hidden'
}

const closeCreate = () => {
  showCreate.value = false
  document.body.style.overflow = ''
}

const submitCreate = () => {
  const f = form.value
  formError.value = ''
  if (!f.title.trim()) {
    formError.value = '请填写活动名称'
    return
  }
  if (!f.venue.trim()) {
    formError.value = '请填写活动地点'
    return
  }
  const start = new Date(f.start).getTime()
  const end = new Date(f.end).getTime()
  if (!start || !end) {
    formError.value = '请选择活动时间'
    return
  }
  if (end <= start) {
    formError.value = '结束时间必须晚于开始时间'
    return
  }
  if (!isValidCapacity(f.capacity)) {
    formError.value = '名额须为 1–999 的整数'
    return
  }

  const createdId = createActivity(
    {
      title: f.title,
      type: f.type,
      venue: f.venue,
      desc: f.desc || '暂无详细说明',
      highlights: [],
      startTime: start,
      endTime: end,
      capacity: f.capacity
    },
    { roleKey: currentRoleKey.value, userName: nicknameOf(currentRoleKey.value) }
  )
  if (!createdId) { formError.value = '请填写有效的活动名额'; return }
  activityNotice.value = '活动已提交，等待管理员审核'
  window.clearTimeout(activityNoticeTimer)
  activityNoticeTimer = window.setTimeout(() => {
    activityNotice.value = ''
  }, 3200)
  closeCreate()
}

onBeforeUnmount(() => {
  window.clearTimeout(activityNoticeTimer)
  window.clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', refreshNow)
  window.removeEventListener('focus', refreshNow)
})
</script>

<style scoped>
.act-page {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 8px 0 40px;
}

.enroll-panel {
  display: grid;
  gap: 16px;
  margin: 22px 0;
  padding: 20px;
  border: 1px solid rgba(128, 34, 52, .12);
  border-radius: 18px;
  background: linear-gradient(145deg, rgba(255, 250, 243, .98), rgba(249, 239, 229, .72));
}
.enroll-panel-head { display: flex; align-items: center; justify-content: space-between; }
.enroll-panel-head h3 { margin: 4px 0 0; color: var(--ink, #39252a); font-size: 19px; }
.enroll-eyebrow { color: var(--accent, #861f32); font-size: 11px; font-weight: 750; letter-spacing: .12em; }
.enroll-step { padding: 6px 10px; border-radius: 999px; background: rgba(134, 31, 50, .08); color: var(--accent, #861f32); font-size: 11px; font-weight: 700; }
.enroll-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
.enroll-grid .field-label b { color: #ad243b; }
.enroll-field-error { color: #b4233c; font-size: 12px; line-height: 1.5; }
.enroll-panel .field-input-invalid { border-color: #c53b50; box-shadow: 0 0 0 3px rgba(197, 59, 80, .09); }
.consent-card { overflow: hidden; border: 1px solid rgba(93, 56, 42, .12); border-radius: 14px; background: rgba(255, 255, 255, .76); }
.consent-card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; color: #493338; font-size: 13px; font-weight: 750; }
.consent-card-head > span { display: inline-flex; align-items: center; gap: 7px; }
.consent-card-head small { color: #9a6a54; font-size: 11px; }
.consent-body { max-height: 178px; overflow-y: auto; overscroll-behavior: contain; padding: 2px 14px 12px; color: #685c58; font-size: 12px; line-height: 1.8; scrollbar-color: #b98b78 #f5eee9; }
.consent-body p { margin: 8px 0; }
.consent-body strong { color: #46353a; }
.consent-check { display: flex; align-items: flex-start; gap: 9px; padding: 11px 14px; border-top: 1px solid rgba(93, 56, 42, .09); color: #57454a; font-size: 12px; line-height: 1.6; cursor: pointer; }
.consent-check input { width: 16px; height: 16px; margin: 1px 0 0; accent-color: #891f35; }
.consent-check input:disabled + span { color: #aaa1a1; }
.enroll-panel :deep(.form-error) { margin: 0; }
.act-modal-footer .btn-enroll:disabled { cursor: not-allowed; opacity: .48; filter: grayscale(.2); }

/* ==============================
   头部
   ============================== */
.pc-act-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  flex-wrap: wrap;
  background: linear-gradient(135deg, #feeee1 0%, #fbe7dc 100%);
  border-radius: 24px;
  padding: 30px 34px;
}

.pc-header-text {
  flex: 1;
  min-width: 280px;
}

.pc-header-badge {
  display: inline-block;
  padding: 7px 18px;
  background: #fff;
  border: 2px solid #ef5654;
  color: #ef5654;
  border-radius: 50px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
  margin-bottom: 14px;
}

.pc-header-title {
  font-size: clamp(20px, 2.4vw, 30px);
  color: #32181f;
  margin: 0 0 10px 0;
  font-weight: 800;
  line-height: 1.3;
}

.pc-header-desc {
  font-size: 14px;
  color: #79636a;
  margin: 0;
  line-height: 1.7;
  max-width: 560px;
}

.pc-header-right {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.pc-header-stats {
  display: flex;
  gap: 12px;
}

.pc-stat {
  background: #fff;
  border-radius: 14px;
  padding: 14px 18px;
  min-width: 88px;
  text-align: center;
  box-shadow: 0 4px 16px rgba(211, 47, 47, 0.09);
}

.pc-stat-num {
  display: block;
  font-size: 24px;
  font-weight: 800;
  color: #ef5654;
  line-height: 1;
}

.pc-stat-label {
  display: block;
  font-size: 11.5px;
  color: #79636a;
  margin-top: 6px;
  font-weight: 600;
}

.pc-btn-publish {
  padding: 13px 24px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: #fff;
  border: none;
  border-radius: 13px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  box-shadow: 0 6px 18px rgba(211, 47, 47, 0.3);
  transition: all 0.22s ease;
  white-space: nowrap;
}

.pc-btn-publish:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 26px rgba(211, 47, 47, 0.4);
}

.m-act-header {
  background: linear-gradient(160deg, #feeee1 0%, #fbe7dc 60%, #fbe9df 100%);
  border-radius: 18px;
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: 0 4px 20px rgba(211, 47, 47, 0.06);
}

.m-header-badge {
  align-self: flex-start;
  padding: 5px 13px;
  background: rgba(255, 255, 255, 0.9);
  border: 1.5px solid rgba(211, 47, 47, 0.15);
  color: #ef5654;
  border-radius: 50px;
  font-size: clamp(10px, 2.5vw, 12px);
  font-weight: 700;
}

.m-header-title {
  font-size: clamp(18px, 5vw, 23px);
  color: #32181f;
  margin: 0;
  font-weight: 800;
  line-height: 1.25;
  word-break: break-word;
}

.m-header-desc {
  font-size: clamp(11px, 3vw, 13px);
  color: #9a858a;
  margin: 0;
  line-height: 1.6;
}

.m-header-stats {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.m-stat {
  flex: 1;
  background: rgba(255, 255, 255, 0.88);
  border-radius: 12px;
  padding: 9px 6px;
  text-align: center;
  box-shadow: 0 2px 10px rgba(211, 47, 47, 0.06);
}

.m-stat-num {
  display: block;
  font-size: clamp(16px, 4.4vw, 20px);
  font-weight: 800;
  color: #ef5654;
  line-height: 1.1;
}

.m-stat-label {
  display: block;
  font-size: clamp(9px, 2.4vw, 11px);
  color: #9a858a;
  margin-top: 3px;
  font-weight: 600;
}

.m-btn-publish {
  margin-top: 4px;
  padding: 11px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: #fff;
  border: none;
  border-radius: 11px;
  font-size: clamp(12px, 3.4vw, 14px);
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(211, 47, 47, 0.28);
}

/* ==============================
   算法推荐
   ============================== */
.reco-section {
  background: linear-gradient(135deg, #f4f7ff 0%, #eaf0ff 100%);
  border: 1.5px solid rgba(91, 107, 255, 0.14);
  border-radius: 20px;
  padding: 20px 22px;
}

.reco-section.is-mobile {
  padding: 15px 14px;
  border-radius: 16px;
}

.reco-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.reco-head-left {
  display: flex;
  align-items: center;
  gap: 9px;
}

.reco-title {
  font-size: 16px;
  font-weight: 800;
  color: #283593;
}

.reco-section.is-mobile .reco-title {
  font-size: clamp(13px, 3.6vw, 15px);
}

.reco-badge {
  font-size: 10.5px;
  font-weight: 700;
  color: #5b6bff;
  background: rgba(91, 107, 255, 0.12);
  padding: 2px 9px;
  border-radius: 9px;
}

.reco-model-note {
  margin: 10px 0 0;
  padding: 8px 12px;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.7;
  color: #6f79a8;
  background: rgba(91, 107, 255, 0.05);
  border-radius: 9px;
  word-break: break-word;
}

.reco-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}

.reco-list.is-mobile {
  display: flex;
  overflow-x: auto;
  gap: 10px;
  padding-bottom: 4px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  scroll-snap-type: x mandatory;
}

.reco-list.is-mobile::-webkit-scrollbar {
  display: none;
}

.reco-card {
  text-align: left;
  background: #fff;
  border: 1.5px solid rgba(91, 107, 255, 0.1);
  border-radius: 15px;
  padding: 14px;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.22s ease;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.reco-list.is-mobile .reco-card {
  flex: 0 0 80vw;
  max-width: 320px;
  scroll-snap-align: center;
}

.reco-card:hover {
  transform: translateY(-3px);
  border-color: #5b6bff;
  box-shadow: 0 10px 26px rgba(91, 107, 255, 0.18);
}

.reco-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.reco-type {
  font-size: 10.5px;
  font-weight: 700;
  color: #fff;
  padding: 3px 9px;
  border-radius: 8px;
  white-space: nowrap;
}

.reco-score {
  font-size: 11px;
  font-weight: 800;
  color: #5b6bff;
  white-space: nowrap;
}

.reco-name {
  font-size: 14px;
  font-weight: 800;
  color: #32181f;
  margin: 0;
  line-height: 1.4;
  word-break: break-word;
}

.reco-venue {
  font-size: 11px;
  color: #9a858a;
  word-break: break-word;
  line-height: 1.45;
}

.reco-reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.reco-reason {
  font-size: 10px;
  font-weight: 600;
  color: #4a56a8;
  background: rgba(91, 107, 255, 0.1);
  padding: 2px 8px;
  border-radius: 8px;
}

.reco-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px dashed rgba(91, 107, 255, 0.16);
  font-size: 11px;
  font-weight: 700;
}

.reco-when {
  color: #ef5654;
}

.reco-seats {
  color: #9a858a;
}

/* ==============================
   筛选
   ============================== */
.act-filters {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.act-filters.is-mobile .filter-group {
  flex-wrap: nowrap;
  overflow-x: auto;
  padding-bottom: 2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.act-filters.is-mobile .filter-group::-webkit-scrollbar {
  display: none;
}

.filter-label {
  font-size: 11.5px;
  font-weight: 700;
  color: #9a858a;
  flex-shrink: 0;
  margin-right: 2px;
}

.filter-chip {
  flex-shrink: 0;
  padding: 7px 14px;
  background: #fff;
  border: 1.5px solid #f4ece4;
  border-radius: 10px;
  color: #79636a;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.act-filters.is-mobile .filter-chip {
  padding: 6px 12px;
  font-size: 11.5px;
}

.filter-chip:hover {
  border-color: #f6c7bd;
  color: #ef5654;
}

.filter-chip.active {
  background: linear-gradient(135deg, #ef5654, #81021f);
  border-color: transparent;
  color: #fff;
  box-shadow: 0 4px 12px rgba(211, 47, 47, 0.24);
}

/* ==============================
   活动列表
   ============================== */
.act-list.is-pc {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.act-list.is-mobile {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.act-card {
  position: relative;
  flex-direction: column;
  display: flex;
  text-align: left;
  background: #fff;
  border: 1.5px solid #f4ece4;
  border-radius: 18px;
  overflow: hidden;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.22s ease;
  box-shadow: 0 2px 14px rgba(26, 35, 50, 0.045);
}

.act-card:hover {
  transform: translateY(-3px);
  border-color: #f6c7bd;
  box-shadow: 0 12px 30px rgba(211, 47, 47, 0.12);
}

.act-card.is-ended {
  opacity: 0.78;
}

.act-card > .roster-trigger {margin:0 16px 14px; align-self:flex-start}
.detail-info-row .roster-trigger {margin-top:6px}
.act-card-body {
  width:100%;
  color:inherit;
  text-align:left;
  font:inherit;
  background:none;
  border:none;
  box-shadow:none;
  cursor:pointer;
  flex: 1;
  min-width: 0;
  padding: 15px 17px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.act-card-top {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.act-type {
  font-size: 10.5px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 8px;
}

.act-status {
  font-size: 10.5px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 8px;
}

.act-title {
  font-size: 15.5px;
  font-weight: 800;
  color: #32181f;
  margin: 0;
  line-height: 1.4;
  word-break: break-word;
}

.act-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.act-meta-item {
  font-size: 11.5px;
  color: #9a858a;
  word-break: break-word;
  line-height: 1.45;
}

.act-desc {
  font-size: 12.5px;
  color: #635057;
  line-height: 1.65;
  margin: 0;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.act-seats {
  display: flex;
  align-items: center;
  gap: 9px;
}

.seats-track {
  flex: 1;
  height: 6px;
  background: #f0f3f7;
  border-radius: 4px;
  overflow: hidden;
}

.seats-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  transition: width 0.4s ease;
}

.seats-text {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: #9a858a;
}

.act-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #f7efe6;
}

.act-rating {
  font-size: 12px;
  font-weight: 800;
  color: #ff9800;
}

.act-rating i {
  font-style: normal;
  font-weight: 600;
  color: #b6a6a9;
  font-size: 10.5px;
}

.act-rating.is-empty {
  color: #b6a6a9;
  font-weight: 600;
}

.act-tag-joined {
  font-size: 11px;
  font-weight: 700;
  color: #2e7d32;
  background: rgba(76, 175, 80, 0.12);
  padding: 2px 9px;
  border-radius: 9px;
}

.act-tag-hint {
  font-size: 11px;
  font-weight: 700;
  color: #ef5654;
}

.act-empty {
  grid-column: 1 / -1;
  text-align: center;
  padding: 46px 0;
  font-size: 13px;
  color: #9a858a;
  background: #fff;
  border-radius: 18px;
}

/* ==============================
   活动详情弹窗
   ============================== */
.act-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 26, 43, 0.82);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2500;
  padding: 20px;
}

.act-modal {
  background: #fff;
  border-radius: 22px;
  width: 100%;
  max-width: 580px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.35);
  animation: actPop 0.3s cubic-bezier(0.34, 1.4, 0.64, 1);
}

@keyframes actPop {
  from { transform: translateY(30px) scale(0.95); opacity: 0; }
  to { transform: translateY(0) scale(1); opacity: 1; }
}

.act-modal.is-mobile {
  max-width: 100%;
  max-height: 90vh;
  border-radius: 20px 20px 0 0;
  align-self: flex-end;
  animation: actSlide 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes actSlide {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.act-modal-banner {
  padding: 20px 22px 18px;
  color: #fff;
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
}

.act-modal-banner::after {
  content: '';
  position: absolute;
  right: -40px;
  top: -40px;
  width: 150px;
  height: 150px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  pointer-events: none;
}

.banner-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  position: relative;
  z-index: 2;
}

.banner-type {
  font-size: 11.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.22);
  padding: 4px 12px;
  border-radius: 20px;
}

.banner-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.24);
  color: #fff;
  font-size: 19px;
  line-height: 1;
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.banner-close:hover {
  background: rgba(255, 255, 255, 0.42);
  transform: rotate(90deg);
}

.banner-close.dark {
  background: #f8f0e7;
  color: #79636a;
}

.banner-close.dark:hover {
  background: #efe4da;
  color: #32181f;
}

.banner-title {
  font-size: 20px;
  margin: 0 0 8px 0;
  font-weight: 800;
  line-height: 1.35;
  word-break: break-word;
  position: relative;
  z-index: 1;
}

.banner-meta {
  font-size: 12.5px;
  opacity: 0.92;
  position: relative;
  z-index: 1;
}

.act-modal-body {
  padding: 18px 22px;
  overflow-y: auto;
  flex: 1;
}

.detail-info {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  background: #fbf4eb;
  border-radius: 13px;
  margin-bottom: 15px;
}

.detail-info-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.detail-icon {
  font-size: 15px;
  flex-shrink: 0;
  margin-top: 1px;
}

.detail-label {
  font-size: 10.5px;
  color: #9a858a;
  font-weight: 700;
  margin-bottom: 2px;
}

.detail-value {
  font-size: 12.5px;
  color: #33415c;
  font-weight: 600;
  line-height: 1.5;
  word-break: break-word;
}

.detail-full {
  color: #ef5654;
  font-weight: 800;
  margin-left: 4px;
}

.detail-desc {
  font-size: 13px;
  color: #635057;
  line-height: 1.75;
  margin: 0 0 14px 0;
  word-break: break-word;
}

.detail-highlights {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 16px;
}

.detail-highlight {
  font-size: 11.5px;
  color: #ef5654;
  background: rgba(211, 47, 47, 0.08);
  padding: 5px 12px;
  border-radius: 16px;
  font-weight: 600;
  word-break: break-word;
}

/* 活动签到卡片 */
.attendance-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 12px;
  margin: 0 0 14px;
  padding: 12px 13px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: linear-gradient(135deg, var(--tint), var(--paper));
}

.attendance-card-head {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: 1 1 200px;
  min-width: 0;
}

.attendance-card-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--paper);
  color: var(--accent);
}

.attendance-card.is-checked .attendance-card-icon {
  background: var(--jujube);
  color: var(--on-wine);
}

.attendance-card-copy { min-width: 0; }
.attendance-card-copy strong { display: block; color: var(--ink); font-size: 14px; line-height: 1.45; }
.attendance-card-copy p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.ticket-open {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  min-height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: var(--jujube);
  color: var(--on-wine);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(73, 18, 22, .18);
}

.ticket-open:hover { filter: brightness(1.08); }

.detail-error,
.review-error {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 12px;
  padding: 9px 11px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--soft);
  color: var(--accent);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.review-error { margin: 0 0 8px; }
.review-rule { margin: 0 0 8px; color: var(--muted); font-size: 11px; line-height: 1.55; }

/* 活动评级 */
.act-reviews {
  padding: 14px;
  background: #fbf4eb;
  border-radius: 13px;
  border: 1.5px solid #f4ece4;
}

.reviews-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.reviews-title {
  font-size: 13.5px;
  font-weight: 800;
  color: #32181f;
}

.reviews-summary {
  display: flex;
  align-items: center;
  gap: 7px;
}

.reviews-avg {
  font-size: 11.5px;
  color: #9a858a;
  font-weight: 600;
}

.review-form {
  padding: 13px;
  background: #fff;
  border-radius: 11px;
  border: 1.5px solid #f5d8cd;
  margin-bottom: 14px;
}

.review-form-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 9px;
  flex-wrap: wrap;
}

.review-form-label {
  font-size: 12px;
  font-weight: 700;
  color: #635057;
}

.review-form-score {
  font-size: 12px;
  font-weight: 700;
  color: #ff9800;
}

.review-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1.5px solid #e8ecf2;
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 12.5px;
  font-family: inherit;
  color: #32181f;
  line-height: 1.6;
  resize: vertical;
  outline: none;
  margin-bottom: 9px;
}

.review-textarea:focus {
  border-color: #ef5654;
  box-shadow: 0 0 0 3px rgba(211, 47, 47, 0.08);
}

.review-submit {
  width: 100%;
  padding: 10px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s ease;
}

.review-submit:disabled {
  background: #e0e0e0;
  color: #9e9e9e;
  cursor: not-allowed;
}

.review-mine-tip,
.review-lock-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.5;
  margin-bottom: 12px;
}

.review-mine-tip {
  background: rgba(76, 175, 80, 0.08);
  border: 1.5px solid rgba(76, 175, 80, 0.2);
  color: #2e7d32;
}

.review-mine-tip { overflow-wrap:anywhere; }

.review-lock-tip {
  background: rgba(120, 144, 156, 0.08);
  border: 1.5px dashed rgba(120, 144, 156, 0.28);
  color: #607d8b;
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.review-item {
  padding-top: 10px;
  border-top: 1px solid #f3e8de;
}

.review-item:first-child {
  padding-top: 0;
  border-top: none;
}

.review-item-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 5px;
}

.review-user {
  overflow-wrap: anywhere;
  min-width: 0;
  font-size: 12px;
  font-weight: 700;
  color: #32181f;
}

.review-time {
  font-size: 10.5px;
  color: #9a858a;
  margin-left: auto;
}

.review-del {
  border: none;
  background: none;
  color: #ef5654;
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
  font-family: inherit;
}

.review-del:hover {
  background: rgba(211, 47, 47, 0.08);
}

.review-content {
  font-size: 12px;
  color: #635057;
  line-height: 1.65;
  margin: 0;
  word-break: break-word;
}

.review-empty {
  padding: 14px 0;
  text-align: center;
  font-size: 12px;
  color: #9a858a;
}

.act-modal-footer {
  display: flex;
  gap: 9px;
  padding: 14px 22px calc(18px + env(safe-area-inset-bottom, 0px));
  border-top: 1.5px solid #f7efe6;
  flex-shrink: 0;
}

.btn-enroll {
  flex: 1;
  padding: 13px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.22s ease;
  box-shadow: 0 5px 16px rgba(211, 47, 47, 0.3);
}

.btn-enroll:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 8px 22px rgba(211, 47, 47, 0.4);
}

.btn-enroll.joined {
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  box-shadow: 0 5px 16px rgba(76, 175, 80, 0.3);
}

.btn-enroll.disabled {
  background: #efe4da;
  color: #a79599;
  box-shadow: none;
  cursor: default;
}

.act-modal-footer .btn-enroll.joined.is-locked:disabled {
  opacity: .82;
  filter: none;
  cursor: default;
}

.btn-del-act {
  flex-shrink: 0;
  padding: 13px 16px;
  background: #fff;
  border: 1.5px solid #f6c7bd;
  border-radius: 12px;
  color: #ef5654;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.22s ease;
}

.btn-del-act:hover {
  background: #feeee1;
}

/* ==============================
   发布活动弹窗
   ============================== */
.create-modal {
  background: #fff;
  border-radius: 22px;
  width: 100%;
  max-width: 520px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.35);
}

.create-modal.is-mobile {
  max-width: 100%;
  max-height: 90vh;
  border-radius: 20px 20px 0 0;
  align-self: flex-end;
}

.create-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 22px;
  border-bottom: 1.5px solid #f7efe6;
  flex-shrink: 0;
}

.create-title {
  font-size: 16px;
  font-weight: 800;
  color: #32181f;
}

.create-body {
  padding: 18px 22px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.field-label {
  font-size: 11.5px;
  font-weight: 700;
  color: #79636a;
}

.field-input,
.field-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1.5px solid #e8ecf2;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 13px;
  font-family: inherit;
  color: #32181f;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  background: #fff;
}

.field-input:focus,
.field-textarea:focus {
  border-color: #ef5654;
  box-shadow: 0 0 0 3px rgba(211, 47, 47, 0.08);
}

.field-textarea {
  resize: vertical;
  line-height: 1.6;
}

.type-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.type-option {
  padding: 7px 13px;
  background: #fbf4eb;
  border: 1.5px solid #f4ece4;
  border-radius: 10px;
  color: #79636a;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s ease;
}

.type-option.active {
  color: #fff;
}

.form-error {
  font-size: 12px;
  color: #b26a00;
  background: rgba(255, 152, 0, 0.1);
  border: 1.5px solid rgba(255, 152, 0, 0.25);
  border-radius: 10px;
  padding: 9px 12px;
  line-height: 1.5;
}

.create-footer {
  display: flex;
  gap: 9px;
  padding: 14px 22px calc(18px + env(safe-area-inset-bottom, 0px));
  border-top: 1.5px solid #f7efe6;
  flex-shrink: 0;
}

.btn-cancel {
  flex: 1;
  padding: 12px;
  background: #f8f0e7;
  border: none;
  border-radius: 11px;
  color: #79636a;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.btn-cancel:hover {
  background: #efe4da;
}

.btn-submit {
  flex: 1;
  padding: 12px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  border: none;
  border-radius: 11px;
  color: #fff;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  box-shadow: 0 5px 16px rgba(211, 47, 47, 0.3);
}

.btn-submit:hover {
  transform: translateY(-1px);
}

@media (max-width: 768px) {
  .enroll-panel { gap: 13px; margin: 16px 0; padding: 15px; border-radius: 15px; }
  .enroll-grid { grid-template-columns: 1fr; gap: 11px; }
  .consent-body { max-height: 160px; }
  .enroll-panel-head h3 { font-size: 17px; }
  .act-overlay {
    padding: 0;
    align-items: flex-end;
  }

  .banner-title {
    font-size: clamp(16px, 4.5vw, 19px);
  }

  .act-modal-body {
    padding: 15px 16px;
  }

  .act-modal-banner {
    padding: 16px 16px 14px;
  }

  .detail-desc {
    font-size: clamp(12px, 3.2vw, 13px);
  }

  .attendance-card { padding: 11px 12px; }
  .ticket-open { width: 100%; }

  .act-modal-footer {
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom, 0px));
  }

  .create-body {
    padding: 15px 16px;
  }

  .create-head {
    padding: 15px 16px;
  }

  .create-footer {
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom, 0px));
  }

  .field-row {
    grid-template-columns: 1fr;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* 统一视觉语言 */
.pc-act-header,
.m-act-header {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(150, 47, 63, 0.09);
  background:
    radial-gradient(circle at 92% 10%, rgba(255, 255, 255, 0.9) 0 7%, transparent 7.3%),
    radial-gradient(circle at 80% 20%, rgba(197, 34, 55, 0.08), transparent 25%),
    linear-gradient(135deg, #fef5ea 0%, #fcefe5 55%, #f1d4c8 100%);
  box-shadow: 0 16px 42px rgba(101, 35, 48, 0.07);
}

.pc-act-header {
  border-radius: 26px;
  padding: 32px 36px;
}

.pc-header-badge,
.m-header-badge {
  border: 1px solid rgba(197, 34, 55, 0.12);
  background: rgba(255, 255, 255, 0.8);
  box-shadow: 0 5px 14px rgba(102, 35, 48, 0.06);
}

.pc-header-title,
.m-header-title {
  letter-spacing: -0.7px;
}

.pc-header-desc,
.m-header-desc {
  color: #746469;
}

.pc-stat,
.m-stat {
  border: 1px solid rgba(143, 61, 76, 0.08);
  border-radius: 15px;
  box-shadow: 0 8px 22px rgba(52, 33, 39, 0.055);
}

.pc-btn-publish,
.m-btn-publish {
  border-radius: 14px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  box-shadow: 0 9px 22px rgba(147, 25, 44, 0.22);
}

.reco-section {
  border-color: rgba(99, 86, 189, 0.13);
  background:
    radial-gradient(circle at 93% 8%, rgba(255, 255, 255, 0.78), transparent 24%),
    linear-gradient(135deg, #f8f7ff 0%, #f1f2ff 100%);
  box-shadow: 0 10px 28px rgba(66, 58, 130, 0.055);
}

.reco-section.is-mobile {
  border-radius: 20px;
}

.reco-card {
  border-color: rgba(107, 93, 183, 0.12);
  border-radius: 17px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 7px 20px rgba(66, 56, 123, 0.055);
}

.reco-list.is-mobile {
  scroll-padding-inline: 14px;
}

.reco-list.is-mobile .reco-card {
  scroll-snap-align: start;
}

.filter-chip {
  border-color: rgba(126, 71, 82, 0.1);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
}

.filter-chip.active {
  background: linear-gradient(135deg, #ef5654, #81021f);
  box-shadow: 0 6px 18px rgba(145, 25, 44, 0.2);
}

.act-filters.is-mobile .filter-group {
  padding-inline: 1px 20px;
  mask-image: linear-gradient(to right, #000 calc(100% - 18px), transparent);
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 18px), transparent);
}

.act-card {
  border-color: rgba(139, 62, 76, 0.09);
  border-radius: 19px;
  box-shadow: 0 8px 24px rgba(45, 32, 37, 0.055);
}

.act-card:hover {
  transform: translateY(-2px);
  border-color: rgba(197, 34, 55, 0.2);
  box-shadow: 0 14px 32px rgba(106, 34, 48, 0.1);
}

.btn-enroll,
.btn-submit {
  border-radius: 12px;
  background: linear-gradient(135deg, #ef5654, #81021f);
}

.act-modal,
.create-modal {
  border: 1px solid rgba(138, 65, 79, 0.09);
  border-radius: 24px;
}

@media (max-width: 768px) {
  .act-page {
    gap: 17px;
    padding-top: 15px;
  }

  .m-act-header {
    padding: 20px 17px 17px;
    border-radius: 23px;
  }

  .m-header-title {
    font-size: clamp(21px, 5.8vw, 26px);
  }

  .m-stat {
    border-radius: 13px;
  }

  .act-card {
    border-radius: 17px;
  }
}

.activity-review-strip {
  padding: 16px 18px;
  border: 1px solid rgba(129, 2, 31, 0.1);
  border-radius: 20px;
  background:
    radial-gradient(circle at 94% 5%, rgba(239, 86, 84, 0.12), transparent 30%),
    var(--apple-surface);
  box-shadow: var(--apple-shadow);
}

.activity-review-strip-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.activity-review-strip-icon {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 11px;
  background: rgba(239, 86, 84, 0.12);
  color: var(--palette-burgundy);
}

.activity-review-strip-head > div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.activity-review-strip-head strong {
  color: var(--apple-ink);
  font-size: 13px;
  font-weight: 700;
}

.activity-review-strip-head small {
  color: var(--apple-tertiary);
  font-size: 9.5px;
}

.activity-review-strip-count {
  min-width: 22px;
  margin-left: auto;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(239, 86, 84, 0.12);
  color: var(--palette-burgundy);
  font-size: 9px;
  font-weight: 700;
  text-align: center;
}

.activity-review-strip-list {
  display: grid;
  gap: 7px;
  margin-top: 12px;
}

.activity-review-strip-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 11px;
  border-radius: 12px;
  background: rgba(129, 2, 31, 0.035);
}

.activity-review-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 3px 7px;
  border-radius: 7px;
  font-size: 9px;
  font-weight: 700;
}

.activity-review-strip-item > div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.activity-review-strip-item strong {
  color: var(--apple-ink);
  font-size: 11.5px;
  font-weight: 680;
  line-height: 1.45;
}

.activity-review-strip-item span,
.activity-review-strip-item small {
  color: var(--apple-tertiary);
  font-size: 9px;
  line-height: 1.55;
}

.activity-review-strip-item small {
  color: var(--palette-burgundy);
}

.activity-submit-toast {
  position: fixed;
  left: 50%;
  bottom: calc(88px + env(safe-area-inset-bottom, 0px));
  z-index: 2800;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 13px;
  border: 1px solid rgba(254, 238, 225, 0.15);
  border-radius: 999px;
  background: rgba(49, 5, 17, 0.94);
  color: var(--palette-lotus-white);
  box-shadow: 0 10px 28px rgba(37, 0, 10, 0.24);
  font-size: 10.5px;
  font-weight: 620;
  transform: translateX(-50%);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

:root[data-theme="dark"] .activity-review-strip {
  border-color: rgba(254, 238, 225, 0.09);
}

:root[data-theme="dark"] .activity-review-strip-icon,
:root[data-theme="dark"] .activity-review-strip-count {
  background: rgba(239, 86, 84, 0.13);
  color: #ffaaa7;
}

:root[data-theme="dark"] .activity-review-strip-item {
  background: rgba(239, 86, 84, 0.07);
}

:root[data-theme="dark"] .activity-review-strip-item small {
  color: #ffaaa7;
}

@media (min-width: 769px) {
  .activity-submit-toast {
    bottom: 28px;
  }
}

@media (max-width: 768px) {
  .activity-review-strip {
    padding: 14px;
    border-radius: 18px;
  }

  .activity-review-strip-item {
    flex-direction: column;
    gap: 7px;
  }
}
</style>
