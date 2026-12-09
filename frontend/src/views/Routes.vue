<template>
  <div class="routes-page">
    <!-- ==============================
         PC 端模板
         ============================== -->
    <template v-if="!isMobile">
      <!-- 页面头部 -->
      <div class="pc-page-header">
        <div class="pc-page-badge">路线推荐</div>
        <h1 class="pc-page-title">上海红十字文化路线</h1>
        <p class="pc-page-subtitle">从固定主题路线到 AI 智能规划，选择适合您的时间与兴趣的参观方式。</p>
      </div>

      <!-- Tab 切换 -->
      <div class="pc-tabs-wrap">
        <div class="pc-tabs">
          <button
            class="pc-tab-btn"
            :class="{ active: currentTab === 'fixed' }"
            @click="switchTab('fixed')"
          >
            <span class="pc-tab-icon"><AppIcon name="clipboard" size="16" /></span>
            <span class="pc-tab-text">固定路线推荐</span>
          </button>
          <button
            class="pc-tab-btn"
            :class="{ active: currentTab === 'ai' }"
            @click="switchTab('ai')"
          >
            <span class="pc-tab-icon"><AppIcon name="sparkles" size="16" /></span>
            <span class="pc-tab-text">AI 智能推荐</span>
          </button>
        </div>
      </div>

      <!-- Tab 1：固定路线推荐 -->
      <div v-if="currentTab === 'fixed'" class="pc-tab-content">
        <article class="route-package">
          <header class="route-package-head">
            <div class="route-package-heading">
              <span class="route-package-label">
                <AppIcon name="route" size="14" />
                {{ routeMeta.label }}
              </span>
              <h2>{{ routeMeta.title }}</h2>
              <p>{{ routeMeta.summary }}</p>
            </div>
            <div class="route-package-metrics">
              <span><AppIcon name="clock" size="14" /> {{ routeMeta.duration }}</span>
              <span><AppIcon name="route" size="14" /> {{ routeMeta.transport }}</span>
              <span><AppIcon name="pin" size="14" /> {{ sortedLocations.length }} 站</span>
            </div>
          </header>

          <RouteGisMap
            :stops="sortedLocations"
            :geometry="routeMeta.geometry"
            :legs="routeMeta.walkingLegs"
            :distance="routeMeta.walkingDistance"
            :duration="routeMeta.walkingDuration"
            @select="openModal"
          />

          <div class="route-package-stops">
            <button
              v-for="(loc, index) in sortedLocations"
              :key="loc.id"
              type="button"
              class="route-package-stop"
              :class="{ 'is-checked': hasCheckedIn(loc.id) }"
              @click="openModal(loc)"
            >
              <span class="route-package-index">{{ index + 1 }}</span>
              <span class="route-package-copy">
                <span class="route-package-name-row">
                  <strong>{{ loc.name }}</strong>
                  <span class="route-package-category">{{ loc.category }}</span>
                </span>
                <span class="route-package-place">
                  <AppIcon name="pin" size="12" />
                  {{ loc.location }}
                  <span v-if="getAvgRating(loc.id)" class="route-package-rating">
                    <AppIcon name="starFill" size="10" /> {{ getAvgRating(loc.id) }}
                  </span>
                </span>
                <span class="route-package-desc">{{ loc.description }}</span>
                <span class="route-package-tags">
                  <span v-for="tag in loc.highlights.slice(0, 3)" :key="tag">{{ tag }}</span>
                </span>
              </span>
              <span class="route-package-status">
                <span v-if="hasCheckedIn(loc.id)" class="is-done"><AppIcon name="check" size="13" /> 已打卡</span>
                <span v-else>查看详情 <AppIcon name="chevronRight" size="14" /></span>
              </span>
            </button>
          </div>
        </article>
      </div>

      <!-- Tab 2：AI 智能推荐 -->
      <div v-if="currentTab === 'ai'" class="pc-tab-content">
        <!-- 预设问题区域 -->
        <div class="pc-ai-card pc-ai-question-card route-ai-panel">
          <div class="route-ai-hero">
            <div class="route-ai-hero-icon"><AppIcon name="sparkles" size="24" /></div>
            <div class="route-ai-hero-copy">
              <span class="route-ai-eyebrow">AI ROUTE PLANNER</span>
              <h3>按展陈主题规划红十字历史路线</h3>
              <p>从运动起源、组织沿革、战时救护到当代红会，让 AI 帮你梳理一条有史料依据的城市路线。</p>
            </div>
            <div class="route-ai-orbit" aria-hidden="true">
              <AppIcon name="brain" size="22" />
            </div>
          </div>

          <div class="route-ai-capabilities">
            <span><AppIcon name="route" size="13" /> 智能动线</span>
            <span><AppIcon name="clock" size="13" /> 时间匹配</span>
            <span><AppIcon name="lightbulb" size="13" /> 实用信息</span>
          </div>

          <div class="route-ai-section-head">
            <div>
              <span>精选旅行主题</span>
              <small>选一个方向，立即生成专属路线</small>
            </div>
            <span class="route-ai-section-count">{{ presetQuestions.length }} 个方向</span>
          </div>

          <div class="pc-preset-questions">
            <button
              v-for="(q, idx) in presetQuestions"
              :key="idx"
              type="button"
              class="pc-preset-item"
              :class="{ selected: selectedQuestion === q.label, loading: aiLoading && selectedQuestion === q.label }"
              @click="selectAndAsk(q)"
            >
              <span class="pc-preset-icon"><AppIcon :name="q.icon" size="19" /></span>
              <span class="pc-preset-copy">
                <span class="pc-preset-label">{{ q.label }}</span>
                <span class="pc-preset-hint">{{ q.hint }}</span>
              </span>
              <span v-if="q.tag" class="pc-preset-tag">{{ q.tag }}</span>
              <span class="pc-preset-arrow"><AppIcon name="chevronRight" size="15" /></span>
              <span v-if="aiLoading && selectedQuestion === q.label" class="pc-preset-spinner"></span>
            </button>
          </div>

          <!-- 自定义提问区 -->
          <div class="pc-custom-ask route-ai-composer">
            <div class="pc-custom-ask-label">
              <span class="pc-ask-emoji"><AppIcon name="message" size="17" /></span>
              <span class="route-ai-composer-title">
                <strong>还有更具体的计划？</strong>
                <small>直接描述时间、起点和同行人，AI 会继续理解。</small>
              </span>
            </div>
            <div class="pc-custom-ask-input">
              <textarea
                v-model="customQuestion"
                class="pc-ask-textarea"
                rows="2"
                placeholder="例如：我想用一天时间了解上海红十字运动从1904年到当代的组织沿革，请按历史顺序安排地点和交通"
                @keydown.enter.ctrl="submitCustom"
              ></textarea>
              <button
                class="pc-btn-ask-submit"
                :disabled="aiLoading || !customQuestion.trim()"
                @click="submitCustom"
              >
                <span v-if="aiLoading && isCustomAsk" class="pc-submit-spinner"></span>
                <span v-else class="pc-submit-arrow"><AppIcon name="arrowRight" size="16" /></span>
                <span class="pc-submit-text">{{ aiLoading && isCustomAsk ? '生成中...' : '生成路线' }}</span>
              </button>
            </div>
            <div class="pc-custom-ask-tip">
              小提示：Ctrl + Enter 快捷提交 · 可告诉 AI 您的起点、时间、兴趣偏好等
            </div>
            <div class="route-ai-composer-note">
              <AppIcon name="lock" size="12" /> 仅基于当前红十字地点库生成，不会编造场馆
            </div>
          </div>
        </div>

        <!-- AI 加载中：实时显示生成过程 -->
        <div
          v-if="aiLoading && !aiAnswer"
          class="pc-ai-card pc-ai-loading-card route-ai-loading-card"
          aria-live="polite"
        >
          <div class="route-loading-glow" aria-hidden="true"></div>
          <div class="route-loading-header">
            <div class="route-loading-visual" aria-hidden="true">
              <span class="route-loading-orbit"></span>
              <span class="route-loading-orb">
                <AppIcon name="sparkles" size="21" />
              </span>
            </div>
            <div class="route-loading-copy">
              <span class="route-loading-eyebrow">AI ROUTE ENGINE</span>
              <h3>正在生成您的专属路线</h3>
              <p>正在综合兴趣、距离与参观节奏，请稍候片刻。</p>
            </div>
            <span class="route-loading-live"><i></i> AI 处理中</span>
          </div>

          <div class="route-loading-progress-row">
            <span>路线规划进度</span>
            <strong>{{ loadingProgressPercent }}%</strong>
          </div>
          <div
            class="route-loading-track"
            role="progressbar"
            aria-label="AI 路线规划进度"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="loadingProgressPercent"
          >
            <span :style="{ width: loadingProgressPercent + '%' }"></span>
          </div>

          <ol class="route-loading-steps">
            <li
              v-for="(step, i) in loadingPhases"
              :key="step"
              class="route-loading-step"
              :class="{ active: loadingPhaseIndex === i, done: loadingPhaseIndex > i }"
            >
              <span class="route-loading-step-icon">
                <AppIcon
                  :name="loadingPhaseIndex > i ? 'check' : loadingPhaseIndex === i ? 'sparkles' : 'circle'"
                  size="13"
                />
              </span>
              <span class="route-loading-step-copy">
                <strong>{{ step }}</strong>
                <small>{{ loadingPhaseIndex > i ? '已完成' : loadingPhaseIndex === i ? '正在处理' : '等待中' }}</small>
              </span>
              <span v-if="loadingPhaseIndex === i" class="route-loading-wave" aria-hidden="true">
                <i></i><i></i><i></i>
              </span>
            </li>
          </ol>

          <div class="route-loading-foot">
            <span><AppIcon name="lock" size="12" /> 结果只会使用当前地点库生成</span>
            <span>{{ loadingPhaseIndex + 1 }} / {{ loadingPhases.length }}</span>
          </div>
        </div>

        <!-- AI 回答结果区域 -->
        <div v-if="aiAnswer" class="pc-ai-card pc-ai-result-card">
          <div class="pc-ai-result-header">
            <span class="pc-result-badge"><AppIcon name="sparkles" size="13" /> AI 推荐路线</span>
            <button class="pc-btn-refresh" @click="clearAnswer">清空重新生成</button>
          </div>

          <div class="pc-ai-result-question">
            <span class="pc-q-label">您的问题：</span>
            <span class="pc-q-text">{{ aiAnswer.question }}</span>
          </div>

          <div v-if="aiAnswer.routeGenerationProcess" class="pc-ai-process">
            <div class="pc-process-title"><AppIcon name="brain" size="15" /> 路线生成过程</div>
            <p class="pc-process-text">{{ displayedProcess }}</p>
            <span v-if="isTyping" class="pc-process-cursor">▍</span>
          </div>

          <div v-if="aiAnswer.steps && aiAnswer.steps.length > 0" class="pc-ai-steps">
            <div
              v-for="(step, idx) in aiAnswer.steps"
              :key="idx"
              class="pc-ai-step-item"
            >
              <div class="pc-ai-step-index">{{ idx + 1 }}</div>
              <div class="pc-ai-step-content">
                <h4 class="pc-ai-step-name">{{ step.name }}</h4>
                <div class="pc-ai-step-meta">{{ step.meta }}</div>
                <p class="pc-ai-step-desc">{{ step.desc }}</p>

                <div v-if="step.history" class="pc-ai-step-section pc-history-section">
                  <div class="pc-section-label"><AppIcon name="history" size="13" /> 历史故事</div>
                  <p class="pc-section-text">{{ step.history }}</p>
                </div>

                <div v-if="step.highlights && step.highlights.length > 0" class="pc-ai-step-section pc-highlights-section">
                  <div class="pc-section-label">⭐ 参观亮点</div>
                  <ul class="pc-highlights-list">
                    <li v-for="(h, hi) in step.highlights" :key="hi">{{ h }}</li>
                  </ul>
                </div>

                <div class="pc-time-ticket-row">
                  <div v-if="step.best_time || step.bestTime" class="pc-time-ticket-item">
                    <span class="pc-item-icon"><AppIcon name="clock" size="15" /></span>
                    <div class="pc-item-content">
                      <div class="pc-item-label">最佳时间</div>
                      <div class="pc-item-value">{{ step.best_time || step.bestTime }}</div>
                    </div>
                  </div>
                  <div v-if="step.ticket" class="pc-time-ticket-item">
                    <span class="pc-item-icon"><AppIcon name="ticket" size="15" /></span>
                    <div class="pc-item-content">
                      <div class="pc-item-label">门票预约</div>
                      <div class="pc-item-value">{{ step.ticket }}</div>
                    </div>
                  </div>
                </div>

                <div class="pc-food-photo-row">
                  <div v-if="step.nearby_food || step.nearbyFood" class="pc-food-photo-item pc-food-item">
                    <span class="pc-item-icon"><AppIcon name="food" size="15" /></span>
                    <div class="pc-item-content">
                      <div class="pc-item-label">附近餐饮</div>
                      <div class="pc-item-value">{{ step.nearby_food || step.nearbyFood }}</div>
                    </div>
                  </div>
                  <div v-if="step.photo_spots && step.photo_spots.length > 0" class="pc-food-photo-item pc-photo-item">
                    <span class="pc-item-icon"><AppIcon name="camera" size="15" /></span>
                    <div class="pc-item-content">
                      <div class="pc-item-label">拍照打卡点</div>
                      <div class="pc-item-value">{{ step.photo_spots.join('、') }}</div>
                    </div>
                  </div>
                </div>

                <div v-if="step.practical_tips && step.practical_tips.length > 0" class="pc-ai-step-section pc-practical-section">
                  <div class="pc-section-label"><AppIcon name="lightbulb" size="13" /> 实用贴士</div>
                  <ul class="pc-practical-list">
                    <li v-for="(pt, pti) in step.practical_tips" :key="pti">{{ pt }}</li>
                  </ul>
                </div>

                <div v-if="step.tips" class="pc-ai-step-tips">
                  <span v-for="(tip, ti) in step.tips" :key="ti" class="pc-step-chip">{{ tip }}</span>
                </div>
              </div>
            </div>
          </div>

          <div v-else class="pc-ai-raw-content">
            <p class="pc-ai-raw-text">{{ aiAnswer.raw }}</p>
          </div>

          <div v-if="aiAnswer.summary" class="pc-ai-summary">
            <div class="pc-summary-title"><AppIcon name="note" size="14" /> 路线要点</div>
            <ul class="pc-summary-list">
              <li v-for="(s, i) in aiAnswer.summary" :key="i">{{ s }}</li>
            </ul>
          </div>
        </div>
      </div>
    </template>

    <!-- ==============================
         移动端模板
         ============================== -->
    <template v-else>
      <!-- 页面头部（紧凑） -->
      <div class="mobile-page-header">
        <div class="mobile-page-badge">路线推荐</div>
        <h1 class="mobile-page-title">上海红十字文化路线</h1>
        <p class="mobile-page-subtitle">选择固定主题路线或 AI 智能规划，开始城市历史探索。</p>
      </div>

      <!-- Tab 切换（全宽度按钮样式） -->
      <div class="mobile-tabs-wrap">
        <div class="mobile-tabs">
          <button
            class="mobile-tab-btn"
            :class="{ active: currentTab === 'fixed' }"
            @click="switchTab('fixed')"
          >
            <span class="mobile-tab-text">固定路线</span>
          </button>
          <button
            class="mobile-tab-btn"
            :class="{ active: currentTab === 'ai' }"
            @click="switchTab('ai')"
          >
            <span class="mobile-tab-text">AI 推荐</span>
          </button>
        </div>
      </div>

      <!-- Tab 1：固定路线推荐（移动端单列紧凑卡片） -->
      <div v-if="currentTab === 'fixed'" class="mobile-tab-content">
        <article class="route-package is-mobile">
          <header class="route-package-head">
            <div class="route-package-heading">
              <span class="route-package-label">
                <AppIcon name="route" size="13" />
                {{ routeMeta.label }}
              </span>
              <h2>{{ routeMeta.title }}</h2>
              <p>{{ routeMeta.summary }}</p>
            </div>
            <div class="route-package-metrics">
              <span><AppIcon name="clock" size="12" /> {{ routeMeta.duration }}</span>
              <span><AppIcon name="pin" size="12" /> {{ sortedLocations.length }} 站</span>
            </div>
          </header>

          <RouteGisMap
            :stops="sortedLocations"
            :geometry="routeMeta.geometry"
            :legs="routeMeta.walkingLegs"
            :distance="routeMeta.walkingDistance"
            :duration="routeMeta.walkingDuration"
            @select="openModal"
          />

          <div class="route-package-stops">
            <button
              v-for="(loc, index) in sortedLocations"
              :key="loc.id"
              type="button"
              class="route-package-stop"
              :class="{ 'is-checked': hasCheckedIn(loc.id) }"
              @click="openModal(loc)"
            >
              <span class="route-package-index">{{ index + 1 }}</span>
              <span class="route-package-copy">
                <span class="route-package-name-row">
                  <strong>{{ loc.name }}</strong>
                  <span class="route-package-category">{{ loc.category }}</span>
                </span>
                <span class="route-package-place">
                  <AppIcon name="pin" size="11" />
                  {{ loc.location }}
                </span>
                <span class="route-package-desc">{{ loc.description }}</span>
                <span class="route-package-tags">
                  <span v-for="tag in loc.highlights.slice(0, 2)" :key="tag">{{ tag }}</span>
                </span>
              </span>
              <span class="route-package-status">
                <span v-if="hasCheckedIn(loc.id)" class="is-done"><AppIcon name="check" size="12" /></span>
                <span v-else><AppIcon name="chevronRight" size="14" /></span>
              </span>
            </button>
          </div>
        </article>
      </div>

      <!-- Tab 2：AI 智能推荐（移动端紧凑） -->
      <div v-if="currentTab === 'ai'" class="mobile-tab-content">
        <!-- 预设问题区域（单列卡片） -->
        <div class="mobile-ai-card mobile-ai-question-card route-ai-panel">
          <div class="route-ai-hero is-mobile">
            <div class="route-ai-hero-icon"><AppIcon name="sparkles" size="21" /></div>
            <div class="route-ai-hero-copy">
              <span class="route-ai-eyebrow">AI ROUTE PLANNER</span>
              <h3>按展陈主题规划历史路线</h3>
              <p>选择红十字历史主题，AI 会结合文献内容和可用时间安排参观顺序。</p>
            </div>
            <div class="route-ai-orbit" aria-hidden="true">
              <AppIcon name="brain" size="18" />
            </div>
          </div>

          <div class="route-ai-capabilities is-mobile">
            <span><AppIcon name="route" size="12" /> 智能动线</span>
            <span><AppIcon name="clock" size="12" /> 时间匹配</span>
            <span><AppIcon name="lightbulb" size="12" /> 实用信息</span>
          </div>

          <div class="route-ai-section-head is-mobile">
            <div>
              <span>从这里开始</span>
              <small>选择最接近你想法的方向</small>
            </div>
            <span class="route-ai-section-count">{{ presetQuestions.length }} 个灵感</span>
          </div>

          <div class="mobile-preset-questions">
            <button
              v-for="(q, idx) in presetQuestions"
              :key="idx"
              type="button"
              class="mobile-preset-item"
              :class="{ selected: selectedQuestion === q.label, loading: aiLoading && selectedQuestion === q.label }"
              @click="selectAndAsk(q)"
            >
              <span class="mobile-preset-icon"><AppIcon :name="q.icon" size="18" /></span>
              <span class="mobile-preset-copy">
                <span class="mobile-preset-label">{{ q.label }}</span>
                <span class="mobile-preset-hint">{{ q.hint }}</span>
              </span>
              <span v-if="q.tag" class="mobile-preset-tag">{{ q.tag }}</span>
              <span class="mobile-preset-arrow"><AppIcon name="chevronRight" size="14" /></span>
              <span v-if="aiLoading && selectedQuestion === q.label" class="mobile-preset-spinner"></span>
            </button>
          </div>

          <div class="mobile-custom-ask route-ai-composer">
            <div class="mobile-custom-ask-label">
              <span class="route-ai-composer-icon"><AppIcon name="message" size="14" /></span>
              <span class="route-ai-mobile-composer-title">或直接描述需求</span>
              <small>时间 · 起点 · 同行人</small>
            </div>
            <textarea
              v-model="customQuestion"
              class="mobile-ask-textarea"
              rows="2"
              placeholder="例如：上午9点从虹桥出发，下午3点前游览3个最有故事感的地点"
              @keydown.enter.ctrl="submitCustom"
            ></textarea>
            <button
              class="mobile-btn-ask-submit"
              :disabled="aiLoading || !customQuestion.trim()"
              @click="submitCustom"
            >
              <span v-if="aiLoading && isCustomAsk" class="mobile-submit-spinner"></span>
              <span v-else><AppIcon name="arrowRight" size="15" /></span>
              <span class="mobile-submit-text">{{ aiLoading && isCustomAsk ? '生成中...' : '生成路线' }}</span>
            </button>
            <div class="route-ai-composer-note">
              <AppIcon name="lock" size="12" /> 仅使用当前地点库，结果可继续调整
            </div>
          </div>
        </div>

        <!-- AI 加载中：实时显示生成过程 -->
        <div
          v-if="aiLoading && !aiAnswer"
          class="mobile-ai-card mobile-ai-loading-card route-ai-loading-card"
          aria-live="polite"
        >
          <div class="route-loading-glow" aria-hidden="true"></div>
          <div class="route-loading-header">
            <div class="route-loading-visual" aria-hidden="true">
              <span class="route-loading-orbit"></span>
              <span class="route-loading-orb">
                <AppIcon name="sparkles" size="18" />
              </span>
            </div>
            <div class="route-loading-copy">
              <span class="route-loading-eyebrow">AI ROUTE ENGINE</span>
              <h3>正在生成您的专属路线</h3>
              <p>综合兴趣、距离与参观节奏。</p>
            </div>
            <span class="route-loading-live"><i></i> AI 处理中</span>
          </div>

          <div class="route-loading-progress-row">
            <span>路线规划进度</span>
            <strong>{{ loadingProgressPercent }}%</strong>
          </div>
          <div
            class="route-loading-track"
            role="progressbar"
            aria-label="AI 路线规划进度"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="loadingProgressPercent"
          >
            <span :style="{ width: loadingProgressPercent + '%' }"></span>
          </div>

          <ol class="route-loading-steps">
            <li
              v-for="(step, i) in loadingPhases"
              :key="step"
              class="route-loading-step"
              :class="{ active: loadingPhaseIndex === i, done: loadingPhaseIndex > i }"
            >
              <span class="route-loading-step-icon">
                <AppIcon
                  :name="loadingPhaseIndex > i ? 'check' : loadingPhaseIndex === i ? 'sparkles' : 'circle'"
                  size="12"
                />
              </span>
              <span class="route-loading-step-copy">
                <strong>{{ step }}</strong>
                <small>{{ loadingPhaseIndex > i ? '已完成' : loadingPhaseIndex === i ? '正在处理' : '等待中' }}</small>
              </span>
              <span v-if="loadingPhaseIndex === i" class="route-loading-wave" aria-hidden="true">
                <i></i><i></i><i></i>
              </span>
            </li>
          </ol>

          <div class="route-loading-foot">
            <span><AppIcon name="lock" size="11" /> 仅使用当前地点库</span>
            <span>{{ loadingPhaseIndex + 1 }} / {{ loadingPhases.length }}</span>
          </div>
        </div>

        <!-- AI 结果（紧凑） -->
        <div v-if="aiAnswer" class="mobile-ai-card mobile-ai-result-card">
          <div class="mobile-ai-result-header">
            <span class="mobile-result-badge"><AppIcon name="sparkles" size="12" /> AI 推荐</span>
            <button class="mobile-btn-refresh" @click="clearAnswer">清空</button>
          </div>

          <div class="mobile-ai-result-question">
            <span class="mobile-q-text">{{ aiAnswer.question }}</span>
          </div>

          <div v-if="aiAnswer.routeGenerationProcess" class="mobile-ai-process">
            <div class="mobile-process-title"><AppIcon name="brain" size="14" /> 路线生成过程</div>
            <p class="mobile-process-text">{{ displayedProcess }}</p>
            <span v-if="isTyping" class="mobile-process-cursor">▍</span>
          </div>

          <div v-if="aiAnswer.steps && aiAnswer.steps.length > 0" class="mobile-ai-steps">
            <div
              v-for="(step, idx) in aiAnswer.steps"
              :key="idx"
              class="mobile-ai-step-item"
            >
              <div class="mobile-ai-step-top">
                <div class="mobile-ai-step-index">{{ idx + 1 }}</div>
                <div class="mobile-ai-step-title">
                  <h4 class="mobile-ai-step-name">{{ step.name }}</h4>
                  <div class="mobile-ai-step-meta">{{ step.meta }}</div>
                </div>
              </div>
              <p class="mobile-ai-step-desc">{{ step.desc }}</p>

              <div v-if="step.best_time || step.bestTime || step.ticket" class="mobile-time-ticket-row">
                <div v-if="step.best_time || step.bestTime" class="mobile-time-ticket-item">
                  <span><AppIcon name="clock" size="14" /></span>
                  <div class="mobile-item-value">{{ step.best_time || step.bestTime }}</div>
                </div>
                <div v-if="step.ticket" class="mobile-time-ticket-item">
                  <span><AppIcon name="ticket" size="14" /></span>
                  <div class="mobile-item-value">{{ step.ticket }}</div>
                </div>
              </div>

              <div v-if="step.nearby_food || step.nearbyFood || (step.photo_spots && step.photo_spots.length > 0)" class="mobile-food-photo-row">
                <div v-if="step.nearby_food || step.nearbyFood" class="mobile-food-photo-item mobile-food-item">
                  <span><AppIcon name="food" size="14" /></span>
                  <div class="mobile-item-value">{{ step.nearby_food || step.nearbyFood }}</div>
                </div>
                <div v-if="step.photo_spots && step.photo_spots.length > 0" class="mobile-food-photo-item mobile-photo-item">
                  <span><AppIcon name="camera" size="14" /></span>
                  <div class="mobile-item-value">{{ step.photo_spots.join('、') }}</div>
                </div>
              </div>
            </div>
          </div>

          <div v-else class="mobile-ai-raw-content">
            <p class="mobile-ai-raw-text">{{ aiAnswer.raw }}</p>
          </div>

          <div v-if="aiAnswer.summary && aiAnswer.summary.length > 0" class="mobile-ai-summary">
            <div class="mobile-summary-title"><AppIcon name="note" size="13" /> 要点</div>
            <ul class="mobile-summary-list">
              <li v-for="(s, i) in aiAnswer.summary" :key="i">{{ s }}</li>
            </ul>
          </div>
        </div>
      </div>
    </template>

    <!-- ==============================
         地点详情弹窗（通用）
         ============================== -->
    <transition name="route-detail">
      <div v-if="selectedLocation" class="modal-overlay" @click.self="closeModal">
        <div class="modal-card" :style="{ '--accent-color': selectedLocation.color }">
        <div class="modal-header">
          <div class="modal-image" :class="{ 'has-image': selectedLocation.image }">
            <img v-if="selectedLocation.image" :src="selectedLocation.image" :alt="selectedLocation.name" />
            <div v-else class="modal-image-placeholder">
              <span class="placeholder-badge">场馆图片 · 待补充</span>
            </div>
            <div class="modal-category">{{ selectedLocation.category }}</div>
            <button class="modal-close" aria-label="关闭地点详情" @click="closeModal">
              <AppIcon name="x" size="18" />
            </button>
          </div>
        </div>

        <div class="modal-body">
          <h2 class="modal-title">{{ selectedLocation.name }}</h2>
          <div class="modal-place"><AppIcon name="pin" size="13" /> {{ selectedLocation.location }}</div>
          <p class="modal-desc">{{ selectedLocation.description }}</p>

          <div class="modal-history">
            <div class="history-label"><AppIcon name="book" size="13" /> 历史背景</div>
            <div class="history-text">{{ selectedLocation.history }}</div>
          </div>

          <div class="modal-highlights">
            <div class="highlights-label"><AppIcon name="sparkles" size="13" /> 亮点内容</div>
            <div class="highlights-list">
              <span v-for="(h, i) in selectedLocation.highlights" :key="i" class="highlight-item">{{ h }}</span>
            </div>
          </div>

          <!-- ====== 地点评价与打分 ====== -->
          <div class="modal-reviews">
            <div class="reviews-head">
              <div class="reviews-head-left">
                <span class="reviews-title"><AppIcon name="starFill" size="14" /> 地点评价</span>
                <span class="reviews-count">{{ reviewStats.count }} 条</span>
              </div>
              <div class="reviews-head-right">
                <StarRating :model-value="reviewStats.avg" readonly size="small" />
                <span class="reviews-avg">{{ reviewStats.count ? reviewStats.avg.toFixed(1) : '—' }}</span>
              </div>
            </div>

            <!-- 各星级分布 -->
            <div v-if="reviewStats.count > 0" class="reviews-dist">
              <div v-for="star in [5, 4, 3, 2, 1]" :key="star" class="dist-row">
                <span class="dist-star"><AppIcon name="starFill" size="10" /> {{ star }}</span>
                <span class="dist-track">
                  <span class="dist-fill" :style="{ width: distPercent(star) }"></span>
                </span>
                <span class="dist-num">{{ reviewStats.distribution[star - 1] }}</span>
              </div>
            </div>

            <!-- 当前角色可评价且尚未评价 -->
            <div v-if="can('review') && !myReview" class="review-form">
              <div class="review-form-head">
                <span class="review-form-label">我的打分</span>
                <StarRating v-model="draftRating" size="normal" />
                <span v-if="draftRating" class="review-form-score">{{ draftRating }} 分</span>
              </div>
              <textarea
                v-model="draftContent"
                class="review-textarea"
                rows="3"
                placeholder="分享你的参观体验，帮助更多人了解这里..."
              ></textarea>
              <button class="review-submit" :disabled="!draftRating" @click="submitReview">
                {{ draftRating ? '发布评价' : '请先选择星级' }}
              </button>
            </div>

            <!-- 当前角色已评价 -->
            <div v-else-if="can('review') && myReview" class="review-mine-tip">
              <span class="mine-avatar" :style="{ background: currentUser.color }">
                <AppIcon :name="currentUser.icon" size="15" />
              </span>
              <span>你已用「{{ currentUser.name }}」身份给出 <strong>{{ myReview.rating }} 星</strong> 评价</span>
            </div>

            <!-- 游客无评价权限 -->
            <div v-else class="review-guest-tip">
              <AppIcon name="user" size="14" /> 游客身份仅可浏览评价，切换到「注册用户」或「志愿者」即可打分
            </div>

            <!-- 评论列表 -->
            <div class="review-list">
              <div v-for="r in locationReviews" :key="r.id" class="review-item">
                <div class="review-item-head">
                  <span class="review-avatar" :style="{ background: roleOf(r.roleKey).color }">
                    <AppIcon :name="roleOf(r.roleKey).icon" size="14" />
                  </span>
                  <span class="review-user">{{ r.userName }}</span>
                  <span v-if="roleOf(r.roleKey).starred" class="review-star-tag">
                    <AppIcon name="starFill" size="10" />{{ roleOf(r.roleKey).starLevel }}
                  </span>
                  <StarRating :model-value="r.rating" readonly size="small" />
                  <span class="review-time">{{ formatReviewTime(r.timestamp) }}</span>
                  <button v-if="can('moderate')" class="review-del" @click="deleteReview(r.id)">删除</button>
                </div>
                <p v-if="r.content" class="review-content">{{ r.content }}</p>
              </div>
              <div v-if="locationReviews.length === 0" class="review-empty">
                还没有人评价过这里，来写下第一条吧
              </div>
            </div>
          </div>

          <div v-if="hasCheckedIn(selectedLocation.id)" class="modal-note-box">
            <div class="note-label"><AppIcon name="note" size="13" /> 我的打卡备注</div>
            <div class="note-content">{{ getCheckinNote(selectedLocation.id) }}</div>
            <div class="note-time">打卡时间: {{ getCheckinTime(selectedLocation.id) }}</div>
          </div>

          <div v-else class="modal-note-input">
            <div class="note-label"><AppIcon name="note" size="13" /> 游览感受（选填）</div>
            <textarea
              v-model="noteText"
              class="note-input"
              rows="4"
              placeholder="请记录您的游览感受或红十字精神感悟..."
            ></textarea>
          </div>
        </div>

          <div class="modal-footer">
            <button v-if="!hasCheckedIn(selectedLocation.id)" class="btn-checkin" @click="doCheckin">
              <AppIcon name="bookmark" size="15" /> 立即打卡
            </button>
            <button v-else class="btn-checked" disabled>
              <AppIcon name="check" size="15" /> 已打卡
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLocationStore } from '../stores/locationStore'
import { useCheckinStore } from '../stores/checkinStore'
import { useViewport } from '../composables/useViewport'
import { useUserStore, ROLES } from '../stores/userStore'
import { useReviewStore, formatReviewTime } from '../stores/reviewStore'
import StarRating from '../components/StarRating.vue'
import RouteGisMap from '../components/RouteGisMap.vue'

const { isMobile } = useViewport()
const route = useRoute()
const router = useRouter()

const { locations, routeLocations, routeMeta } = useLocationStore()
const { hasCheckedIn, addCheckin, getCheckinNote, getCheckinTime } = useCheckinStore()
const { currentRoleKey, currentUser, can } = useUserStore()
const {
  getReviewsByLocation,
  getStats,
  getAvgRating,
  getReviewByRole,
  addReview,
  removeReview
} = useReviewStore()

const selectedLocation = ref(null)
const noteText = ref('')

// 评价打分草稿
const draftRating = ref(0)
const draftContent = ref('')

const sortedLocations = computed(() => {
  return routeLocations.value.length ? routeLocations.value : locations.value
})

// ==============================
// 评价数据（跟随当前弹窗地点）
// ==============================
const EMPTY_STATS = { count: 0, avg: 0, distribution: [0, 0, 0, 0, 0] }

const locationReviews = computed(() =>
  selectedLocation.value ? getReviewsByLocation(selectedLocation.value.id) : []
)

const reviewStats = computed(() =>
  selectedLocation.value ? getStats(selectedLocation.value.id) : EMPTY_STATS
)

const myReview = computed(() =>
  selectedLocation.value ? getReviewByRole(selectedLocation.value.id, currentRoleKey.value) : null
)

const distPercent = (star) => {
  const total = reviewStats.value.count
  if (!total) return '0%'
  return ((reviewStats.value.distribution[star - 1] / total) * 100).toFixed(0) + '%'
}

const roleOf = (key) => ROLES.find(r => r.key === key) || ROLES[3]

const submitReview = () => {
  if (!selectedLocation.value || !draftRating.value) return
  addReview(selectedLocation.value.id, {
    roleKey: currentRoleKey.value,
    userName: currentUser.value.name,
    rating: draftRating.value,
    content: draftContent.value
  })
  draftRating.value = 0
  draftContent.value = ''
}

const deleteReview = (id) => {
  if (!can('moderate')) return
  removeReview(id)
}

const openModal = (loc) => {
  selectedLocation.value = loc
  noteText.value = ''
  draftRating.value = 0
  draftContent.value = ''
  document.body.style.overflow = 'hidden'
}

const closeModal = () => {
  selectedLocation.value = null
  noteText.value = ''
  draftRating.value = 0
  draftContent.value = ''
  document.body.style.overflow = ''
}

// 从地图页跳转过来时（/routes?loc=3）自动打开对应地点详情
onMounted(() => {
  const locId = route.query.loc
  if (!locId) return
  const target = locations.value.find(l => l.id === Number(locId))
  if (!target) return
  openModal(target)
  // 清掉 query，避免刷新后重复弹出
  router.replace({ path: '/routes' })
})

const doCheckin = () => {
  if (selectedLocation.value) {
    addCheckin(selectedLocation.value.id, noteText.value)
  }
}

// ==============================
// Tab 切换逻辑
// ==============================
const currentTab = ref('fixed')
const switchTab = (tab) => {
  currentTab.value = tab
}

// ==============================
// AI 推荐 - 预设问题
// ==============================
const presetQuestions = [
  {
    icon: 'clock',
    label: '半天走完上海红十字运动起源线',
    hint: '重点参观1904年成立地与早期会务旧址',
    tag: '热门'
  },
  {
    icon: 'route',
    label: '从沪城分会到上海市红十字会的组织沿革路线',
    hint: '串联光启路、汉口路和北京西路'
  },
  {
    icon: 'firstAid',
    label: '以红十字医疗救护为主的历史路线',
    hint: '从总医院、分院到战时救护现场'
  },
  {
    icon: 'heart',
    label: '淞沪抗战中的上海红十字人道救援路线',
    hint: '走进国际委员会、南市难民区和上海南站'
  },
  {
    icon: 'globe',
    label: '上海红十字人道外交与城市救助路线',
    hint: '从日侨遣返到越南难民救助'
  },
  {
    icon: 'users',
    label: '红十字青少年与高校组织发展路线',
    hint: '探访少年宫、复旦大学与华东政法学院'
  },
]

// ==============================
// AI 路线推荐：调用后端 Spring Boot 接口
// POST http://localhost:8080/api/ai/route
// 由后端代理访问 DeepSeek，避免在浏览器暴露 API Key
// ==============================

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080') + '/api/ai/route'

const aiLoading = ref(false)
const selectedQuestion = ref('')
const customQuestion = ref('')
const isCustomAsk = ref(false)
const aiAnswer = ref(null)

// 加载阶段文案（用于实时展示 AI 思考过程）
const loadingPhases = [
  '分析需求与偏好',
  '筛选主题匹配地点',
  '设计游览顺序与动线',
  '匹配参观时长与节奏',
  '补充餐饮、拍照与贴士',
]
const loadingPhaseIndex = ref(0)
let loadingTimer = null
const loadingProgressPercent = computed(() =>
  Math.min(94, Math.round(((loadingPhaseIndex.value + 0.6) / loadingPhases.length) * 100))
)

// 打字机：把 routeGenerationProcess 逐字显示
const displayedProcess = ref('')
const isTyping = ref(false)
let typingTimer = null
const TYPE_SPEED_MS = 45 // 每字 45ms，肉眼可清楚看到逐字效果

const startLoadingProgress = () => {
  loadingPhaseIndex.value = 0
  if (loadingTimer) clearInterval(loadingTimer)
  // 每隔 1.2 秒推进一个阶段，循环到最后一个后保持
  loadingTimer = setInterval(() => {
    if (loadingPhaseIndex.value < loadingPhases.length - 1) {
      loadingPhaseIndex.value += 1
    } else {
      clearInterval(loadingTimer)
      loadingTimer = null
    }
  }, 1200)
}

const stopLoadingProgress = () => {
  if (loadingTimer) {
    clearInterval(loadingTimer)
    loadingTimer = null
  }
}

// 链式 setTimeout 实现打字机：每字 45ms，避免 setInterval 在频繁更新时的合并/跳字问题
const startTypingProcess = (fullText) => {
  stopTypingProcess()
  displayedProcess.value = ''
  if (!fullText) {
    isTyping.value = false
    return
  }
  isTyping.value = true
  let i = 0
  const totalLen = fullText.length
  const tick = () => {
    i += 1
    displayedProcess.value = fullText.slice(0, i)
    if (i < totalLen) {
      typingTimer = setTimeout(tick, TYPE_SPEED_MS)
    } else {
      stopTypingProcess()
    }
  }
  // 延迟 200ms 再开始打字，让用户先看到标题与空白，再开始逐字输出
  typingTimer = setTimeout(tick, 200)
}

const stopTypingProcess = () => {
  if (typingTimer) {
    clearTimeout(typingTimer)
    typingTimer = null
  }
  isTyping.value = false
}

const selectAndAsk = async (q) => {
  await askAI(q.label, false)
}

// 处理用户的自由输入提问
const submitCustom = async () => {
  const text = customQuestion.value.trim()
  if (!text || aiLoading.value) return
  await askAI(text, true)
}

// 统一的 AI 提问入口
const askAI = async (question, isCustom) => {
  if (aiLoading.value) return
  selectedQuestion.value = question
  isCustomAsk.value = !!isCustom

  aiLoading.value = true
  aiAnswer.value = null
  stopTypingProcess()
  displayedProcess.value = ''

  // 启动加载阶段进度提示（实时显示思考过程）
  startLoadingProgress()

  const body = {
    question: question,
    locations: locations.value.map(l => ({
      name: l.name,
      category: l.category,
      location: l.location,
      description:
        l.description +
        '（历史背景：' + l.history +
        '；亮点：' + (l.highlights || []).join('、') +
        '；来源：' + (l.source || '展陈稿') +
        '；参观提示：' + (l.visitNote || '以现场开放情况为准') + '）'
    }))
  }

  try {
    const res = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    const data = await res.json()

    if (!res.ok) {
      aiAnswer.value = {
        question: question,
        steps: generateMockRoute(question).steps,
        summary: [
          '后端暂不可用，以下为本地参考路线',
          '请稍后重试以获得 AI 智能推荐',
          '路线经过精心编排，符合您的时间与兴趣',
        ],
        routeGenerationProcess: generateMockRoute(question).process,
        raw: data.error || '请求失败：HTTP ' + res.status,
      }
      // 触发打字机效果显示路线生成过程
      if (aiAnswer.value.routeGenerationProcess) {
        startTypingProcess(aiAnswer.value.routeGenerationProcess)
      }
      return
    }

    const normalizedSteps = (data.steps || []).map(s => ({
      name: s.name,
      meta: s.meta,
      desc: s.desc,
      history: s.history,
      best_time: s.best_time || s.bestTime,
      ticket: s.ticket,
      highlights: s.highlights || [],
      photo_spots: s.photo_spots || s.photoSpots || [],
      nearby_food: s.nearby_food || s.nearbyFood,
      practical_tips: s.practical_tips || s.practicalTips || [],
      tips: s.tips || [],
    }))

    aiAnswer.value = {
      question: question,
      steps: normalizedSteps,
      summary: data.summary || [],
      routeGenerationProcess: data.routeGenerationProcess || data.route_generation_process || '',
      mocked: !!data.mocked,
      errorMessage: data.errorMessage,
      raw: '',
    }
    // 触发打字机效果显示路线生成过程
    if (aiAnswer.value.routeGenerationProcess) {
      startTypingProcess(aiAnswer.value.routeGenerationProcess)
    }
  } catch (err) {
    const fallback = generateMockRoute(question)
    aiAnswer.value = {
      question: question,
      steps: fallback.steps,
      summary: [
        '无法连接到 AI 服务，以下为本地参考路线',
        '请确认后端服务已启动（http://localhost:8080）',
        '请稍后重试以获得 AI 智能推荐',
      ],
      routeGenerationProcess: fallback.process,
      raw: '无法连接后端服务：' + (err?.message || '网络错误') + '\n\n提示：请启动 Spring Boot 后端服务，或在 .env 中配置 VITE_BACKEND_URL。',
    }
    if (aiAnswer.value.routeGenerationProcess) {
      startTypingProcess(aiAnswer.value.routeGenerationProcess)
    }
  } finally {
    stopLoadingProgress()
    loadingPhaseIndex.value = loadingPhases.length - 1
    aiLoading.value = false
    isCustomAsk.value = false
  }
}

// 本地 mock 路线生成
// 为了避免每次生成都高度雷同，按地点类别准备多套文案池并随机抽取
const mockPools = {
  // ============ 博物馆类 ============
  '博物馆': {
    desc: [
      '走进这座专题博物馆，等于翻开了一部中国红十字运动的立体史书。从战地救护到灾后重建，从博爱恤民到国际人道法，每个展厅都在用实物与影像讲述一段不应被遗忘的故事。',
      '与其说是一座博物馆，不如说是一所没有围墙的人道主义课堂。馆藏的多份珍贵文献与老照片，是研究近代中国慈善史的一手材料。',
      '馆内把抽象的『人道、博爱、奉献』翻译成可触摸的实物与场景，让第一次接触红十字文化的访客也能在两小时内建立基本认知框架。',
    ],
    history: [
      '场馆前身可追溯至上世纪三十年代，记录了近代上海作为远东慈善枢纽的黄金年代。',
      '建馆过程中得到了多位红十字先辈后人捐赠的实物，使得馆藏兼具历史厚度与情感温度。',
    ],
    highlights: [
      '序厅的『百年红十字』浮雕墙是镇馆之作',
      '二楼的战地救护实景复原区',
      'AR 互动体验：亲手组装一副老式担架',
      '尾厅的志愿者笑脸墙，收集了上千张笑脸照片',
    ],
    photoSpots: [
      '序厅浮雕墙前的留影角',
      '中庭的红十字主题玻璃穹顶',
      '尾厅的志愿者笑脸墙',
    ],
    nearbyFood: '出门左转进入 XX 路，沿街有几家老字号本帮菜馆；马路对面则是连锁咖啡与轻食店，适合休息补给。',
    practicalTips: [
      '馆内冷气偏足，夏天建议带一件薄外套',
      '讲解器可在服务台免费租借，押金 100 元',
      '每周三上午 10:00 有志愿者免费讲解',
      '二楼有母婴室与无障碍电梯',
    ],
  },
  // ============ 机构类 ============
  '机构': {
    desc: [
      '这里不仅是行政办公地，更像是一扇面向公众的『红十字之窗』：志愿者注册、救护培训、献血预约、应急救援咨询都能一站搞定。',
      '作为城市层面的红十字会机构，它承担着整合社会爱心、对接各类救助资源的中枢角色。',
      '对希望参与志愿服务或了解公益项目运作的访客来说，这里比任何一个展馆都更『活』——因为每天都有真实的人道故事从这里发出。',
    ],
    history: [
      '上海市红十字会成立于 1904 年，是中国最早的城市级红十字组织之一。',
      '新中国成立后，机构几经整合，逐步发展为今天兼具救助、培训、对外联络功能的综合性人道平台。',
    ],
    highlights: [
      '一楼大厅的『爱心捐赠墙』可以留下自己的祝福',
      '志愿者之家：实时滚动显示各类志愿活动报名人数',
      '应急救护培训教室可旁观正在进行的 CPR 训练',
      '会议室外的『十年大事记』走廊',
    ],
    photoSpots: [
      '门厅的红十字会徽大理石浮雕',
      '志愿者之家外的活动照片墙',
      '会议室外的『十年大事记』走廊',
    ],
    nearbyFood: '机构周边有多个商务楼食堂对外开放，午餐时段 30 元左右可吃得很饱；附近咖啡店也很多。',
    practicalTips: [
      '工作日 9:00-17:00 对外开放，周末仅接待预约访客',
      '若想旁观救护培训课程需提前 3 天电话预约',
      '可现场填写志愿者登记表',
      '停车位紧张，建议公共交通出行',
    ],
  },
  // ============ 救灾中心类 ============
  '救灾中心': {
    desc: [
      '物资从入仓到发出不超过 48 小时，这里是中国红十字会系统响应速度最快的备灾中心之一。',
      '对普通访客来说，参观救灾中心能直观理解『人道救援』背后的物流与协作链条。',
      '中心兼具储备、调拨、培训三重功能——既是一座『仓库』，也是一所『学校』，更是一支随时可以出发的『队伍』。',
    ],
    history: [
      '中心始建于上世纪九十年代，2008 年汶川地震后大规模扩建，承担起华东地区重大灾害的应急物资保障任务。',
      '多次在国际国内重大灾害中作为『第一响应』的物资中转站。',
    ],
    highlights: [
      '可亲手触摸救灾帐篷、家庭包等核心物资',
      '调度中心大屏实时显示各仓库物资余量',
      '志愿者分拣流水线参观走廊',
      '应急通讯车与移动医院展示区',
    ],
    photoSpots: [
      '成排的救灾帐篷仓库前',
      '调度中心大屏前',
      '应急通讯车旁的留影角',
    ],
    nearbyFood: '园区食堂对外开放，凭访客证即可用餐；周边高速服务区也可作为备选。',
    practicalTips: [
      '需提前 5 个工作日提交单位介绍信预约',
      '访客通道与作业区严格分离，请勿跨越黄线',
      '现场禁止使用闪光灯，影响仓储扫码作业',
      '可申请志愿者实习，跟随一次物资分拣实操',
    ],
  },
  // ============ 医疗机构类 ============
  '医疗机构': {
    desc: [
      '秉承红十字人道主义精神的医疗机构，把『救死扶伤』四个字落到了流程的每一个细节。',
      '从院前急救到重大公共卫生事件响应，这家医院始终是上海医疗体系中的『红十字担当』。',
      '对希望了解现代医疗如何嵌入人道关怀的访客，这里既是窗口，也是课堂。',
    ],
    history: [
      '前身为上世纪的教会医院，1950 年代由红十字会接管，逐渐发展为集医疗、教学、科研于一体的综合医院。',
      '在多次重大公共卫生事件中承担定点收治任务。',
    ],
    highlights: [
      '院史馆珍藏百年病历与手术器械',
      '急诊大厅的『时间就是生命』雕塑',
      '空中救援直升机停机坪（需提前预约参观）',
      '门诊大厅的志愿者钢琴角',
    ],
    photoSpots: [
      '院史馆入口的老式红十字',
      '门诊大厅的钢琴角',
      '空中救援停机坪的远景视角',
    ],
    nearbyFood: '医院周边有多个面馆与便利店，24 小时不打烊；马路对面有商场餐饮区，品类齐全。',
    practicalTips: [
      '院史馆周一闭馆',
      '门诊区域请勿大声喧哗',
      '停机坪参观仅在非急救时段开放',
      '可申请一日志愿者体验岗',
    ],
  },
  // ============ 国际组织类 ============
  '国际组织': {
    desc: [
      '这里是国际人道法在中国推广的重要节点，也是国际组织与本地合作伙伴沟通的桥梁。',
      '相比其他『看展式』参访，这里更像一个『对话场』——访客有机会接触到真实的国际人道项目。',
      '如果你对国际组织运作感兴趣，这里的图书馆、会议室与项目展示区都是绝佳的观察窗口。',
    ],
    history: [
      '代表处设立以来，长期致力于推动国际人道法在中国的研究、教学与传播。',
      '多次作为东亚地区人道工作协调的枢纽机构。',
    ],
    highlights: [
      '图书馆藏有大量国际人道法原版文献',
      '会议室外的『全球行动地图』',
      '历年项目照片展',
      '员工咖啡区可与工作人员自由交流',
    ],
    photoSpots: [
      '门厅的国际红十字与红新月标志墙',
      '『全球行动地图』前',
      '项目照片展的精选展板前',
    ],
    nearbyFood: '位于市中心商圈周边，西餐、咖啡、轻食选择丰富，人均 60-100 元。',
    practicalTips: [
      '需提前邮件预约并提供身份证件',
      '内部资料区域禁止拍照',
      '员工咖啡区可与工作人员自由交流',
      '公共交通最为便利',
    ],
  },
  // ============ 纪念公园类 ============
  '纪念公园': {
    desc: [
      '与其说是一座公园，不如说是一座『开放式纪念馆』——纪念碑、雕塑、广场在绿意中静静诉说着红十字精神。',
      '非常适合家庭出游、志愿者团建以及任何想找个安静角落感受人道主义氛围的人。',
      '公园内多处设置了可参与的公益装置，例如『承诺墙』『心愿树』，让普通游客也能成为人道行动的一分子。',
    ],
    history: [
      '为纪念中国红十字运动重要历史节点而建，是上海为数不多以『博爱』为主题的开放式纪念空间。',
      '园内的红十字纪念碑由多位国际友人共同揭幕。',
    ],
    highlights: [
      '中央广场的红十字纪念碑',
      '『承诺墙』上可留下自己的公益承诺',
      '志愿者雕塑群',
      '『心愿树』上挂满的祝福卡',
    ],
    photoSpots: [
      '红十字纪念碑前',
      '『承诺墙』旁的全景视角',
      '志愿者雕塑群前',
    ],
    nearbyFood: '公园南门外的商业街有各类餐饮小店；西门有亲子餐厅与简餐。',
    practicalTips: [
      '建议春秋季前往，避开正午暴晒',
      '可自带野餐垫在草坪区休憩',
      '园内有共享充电宝租借点',
      '公园免费开放，停车 5 元/小时',
    ],
  },
  // ============ 默认类 ============
  '默认': {
    desc: [
      '作为上海红十字文化版图中的重要一站，它以一种独特的方式记录并延续着人道主义传统。',
      '来这里不一定要看『展品』，更多是感受一种贯穿城市日常的善意氛围。',
      '推荐给所有对人道主义、城市公益感兴趣的人，你会发现熟悉的城市原来还有这样温柔的一面。',
    ],
    history: [
      '其历史可追溯至近代上海作为远东慈善枢纽的时期。',
      '见证了红十字精神在上海的本土化实践。',
    ],
    highlights: [
      '常年举办红十字主题临时展览',
      '志愿者定期在此开展公益活动',
      '建筑本身融合了近代与现代风格',
      '周边社区氛围浓厚',
    ],
    photoSpots: [
      '建筑正门的红十字标识',
      '馆内主展厅留影角',
      '周边社区的老街景',
    ],
    nearbyFood: '周边街区选择丰富，从本帮菜到西式简餐一应俱全，人均 40-80 元。',
    practicalTips: [
      '建议工作日前往，人流较少',
      '公共交通最为便利',
      '部分展厅禁止使用闪光灯',
      '可关注公众号获取最新活动信息',
    ],
  },
}

const generateMockRoute = (question) => {
  const allLocations = routeLocations.value.length ? routeLocations.value : locations.value
  const asksForDay =
    question.includes('一天') || question.includes('完整') || question.includes('全部')
  const asksForHalfDay =
    question.includes('半天') || question.includes('3-4小时') || question.includes('精华')
  const asksForMedical =
    question.includes('医疗') || question.includes('救护') || question.includes('医院')
  const asksForYouth =
    question.includes('青少年') || question.includes('学校') || question.includes('儿童')
  const asksForDiplomacy =
    question.includes('外交') || question.includes('国际') || question.includes('难民')
  const asksForOrganization =
    question.includes('组织') || question.includes('旧址') || question.includes('制度')

  let candidates = [...allLocations]
  if (asksForMedical) {
    candidates = candidates.filter(location =>
      ['医疗机构', '战时救护'].includes(location.category)
    )
  } else if (asksForYouth) {
    candidates = candidates.filter(location =>
      ['青少年工作', '学校红十字'].includes(location.category)
    )
  } else if (asksForDiplomacy) {
    candidates = candidates.filter(location => location.category === '人道外交')
  } else if (asksForOrganization) {
    candidates = candidates.filter(location =>
      ['诞生地', '组织旧址', '沪城分会', '当代红会'].includes(location.category)
    )
  }
  if (!candidates.length) candidates = [...allLocations]

  const takeCount = asksForDay
    ? candidates.length
    : asksForHalfDay
      ? Math.min(5, candidates.length)
      : Math.min(6, candidates.length)
  const picked = candidates.slice(0, takeCount)

  const steps = picked.map((location, index) => ({
    name: location.name,
    meta: `${location.location} · ${location.category} · 建议停留 ${30 + index * 5} 分钟`,
    desc: location.description,
    history: location.history,
    best_time: '建议上午出发，按历史顺序分段参观；办公和医疗场所请避开繁忙时段。',
    ticket: '旧址和公共场馆的开放情况以现场及官方发布为准，部分地点仅适合外观参观。',
    highlights: location.highlights,
    photo_spots: [],
    nearby_food: '',
    practical_tips: [
      location.visitNote,
      '旧址分布跨越黄浦、静安等区域，建议使用地铁和步行串联。'
    ]
  }))

  const process =
    `根据“${question || routeMeta.title}”，先从两份展陈稿整理出的地点库中筛选符合主题的站点，` +
    `再按照历史时间和组织发展顺序排列 ${steps.length} 站。路线只使用文献中有明确地点线索的地址，` +
    '并保留旧址现状与开放限制提示。'

  return { steps, process }
}

const clearAnswer = () => {
  aiAnswer.value = null
  selectedQuestion.value = ''
  customQuestion.value = ''
  stopLoadingProgress()
  stopTypingProcess()
  displayedProcess.value = ''
  loadingPhaseIndex.value = 0
}
</script>

<style scoped>
.routes-page {
  padding: 32px 0;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

/* ==============================
   PC 端样式
   ============================== */

/* 页面头部 */
.pc-page-header {
  text-align: center;
}

.pc-page-badge {
  display: inline-block;
  padding: 10px 24px;
  background: white;
  border: 2px solid #ef5654;
  color: #ef5654;
  border-radius: 50px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 2px;
  margin-bottom: 20px;
  box-shadow: 0 4px 16px rgba(211, 47, 47, 0.15);
  animation: badgeFadeIn 1s ease-out;
}

@keyframes badgeFadeIn {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

.pc-page-title {
  font-size: clamp(18px, 4vw, 38px);
  color: #32181f;
  margin: 0 0 16px 0;
  font-weight: 800;
  background: linear-gradient(135deg, #32181f 0%, #ef5654 50%, #32181f 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: titleShine 6s ease-in-out infinite;
}

@keyframes titleShine {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

.pc-page-subtitle {
  font-size: 16px;
  color: #79636a;
  margin: 0 auto;
  line-height: 1.8;
  max-width: 720px;
  animation: fadeInUp 1s ease-out 0.3s backwards;
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Tab 切换 */
.pc-tabs-wrap {
  display: flex;
  justify-content: center;
}

.pc-tabs {
  display: inline-flex;
  background: white;
  padding: 6px;
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(26, 35, 50, 0.08);
  gap: 6px;
}

.pc-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 28px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: #79636a;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.pc-tab-btn:hover {
  color: #ef5654;
  background: rgba(211, 47, 47, 0.05);
}

.pc-tab-btn.active {
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  box-shadow: 0 6px 16px rgba(211, 47, 47, 0.35);
  animation: tabActive 0.3s ease-out;
}

@keyframes tabActive {
  from { transform: scale(0.96); }
  to { transform: scale(1); }
}

.pc-tab-icon {
  font-size: 17px;
}

.pc-tab-content {
  animation: tabContentFadeIn 0.45s ease-out;
}

@keyframes tabContentFadeIn {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 固定路线 - 列表 */
.pc-locations-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.pc-loc-card {
  background: #fffaf3;
  border-radius: 22px;
  padding: 28px;
  display: flex;
  align-items: flex-start;
  gap: 24px;
  border: 2px solid #fce4ec;
  cursor: pointer;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;
  animation: cardSlideIn 0.7s ease-out backwards;
}

.pc-loc-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 5px;
  background: linear-gradient(180deg, #ef5654, #ef5654);
  border-radius: 20px 0 0 20px;
  transition: width 0.3s ease;
}

.pc-loc-card::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  width: 120px;
  height: 120px;
  background: radial-gradient(circle at top right, rgba(211, 47, 47, 0.05), transparent 70%);
  transition: all 0.4s ease;
  pointer-events: none;
}

.pc-loc-card:nth-child(1) { animation-delay: 0.05s; }
.pc-loc-card:nth-child(2) { animation-delay: 0.15s; }
.pc-loc-card:nth-child(3) { animation-delay: 0.25s; }
.pc-loc-card:nth-child(4) { animation-delay: 0.35s; }
.pc-loc-card:nth-child(5) { animation-delay: 0.45s; }
.pc-loc-card:nth-child(6) { animation-delay: 0.55s; }
.pc-loc-card:nth-child(7) { animation-delay: 0.65s; }
.pc-loc-card:nth-child(8) { animation-delay: 0.75s; }

@keyframes cardSlideIn {
  from { opacity: 0; transform: translateX(-30px); }
  to { opacity: 1; transform: translateX(0); }
}

.pc-loc-card:hover {
  transform: translateX(8px);
  border-color: #ef5654;
  box-shadow: 0 12px 40px rgba(255, 112, 67, 0.18);
}

.pc-loc-card:hover::before {
  width: 8px;
}

.pc-loc-card:hover::after {
  width: 180px;
  height: 180px;
}

.pc-loc-card.pc-loc-checked {
  border-color: #c8e6c9;
  background: linear-gradient(135deg, #f1f8e9 0%, #fffaf3 100%);
}

.pc-loc-card.pc-loc-checked::before {
  background: linear-gradient(180deg, #4caf50, #81c784);
}

.pc-loc-card.pc-loc-checked:hover {
  border-color: #4caf50;
  box-shadow: 0 12px 40px rgba(76, 175, 80, 0.22);
}

.pc-loc-number {
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  font-size: 24px;
  font-weight: 800;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px rgba(211, 47, 47, 0.3);
  transition: all 0.4s ease;
  position: relative;
}

.pc-loc-card:hover .pc-loc-number {
  transform: rotate(-8deg) scale(1.1);
  box-shadow: 0 10px 24px rgba(211, 47, 47, 0.45);
}

.pc-loc-card.pc-loc-checked .pc-loc-number {
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  box-shadow: 0 6px 18px rgba(76, 175, 80, 0.3);
}

.pc-loc-number::after {
  content: '';
  position: absolute;
  top: -4px;
  right: -4px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ef5654;
  animation: dotPulse 2s ease-in-out infinite;
}

.pc-loc-card.pc-loc-checked .pc-loc-number::after {
  background: #81c784;
}

@keyframes dotPulse {
  0%, 100% { transform: scale(1); opacity: 0.9; }
  50% { transform: scale(1.35); opacity: 0.6; }
}

.pc-loc-icon {
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  border-radius: 18px;
  background: linear-gradient(135deg, #feeee1, #f5d8cd);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  transition: all 0.4s ease;
  overflow: hidden;
}

.pc-loc-card:hover .pc-loc-icon {
  transform: rotate(5deg) scale(1.08);
  background: linear-gradient(135deg, #f5d8cd, #f0c9bd);
}

.pc-cross-outer {
  width: 50px;
  height: 50px;
  position: relative;
  animation: crossBreath 3s ease-in-out infinite;
}

.pc-cross-h, .pc-cross-v {
  position: absolute;
  top: 50%;
  left: 50%;
  background: linear-gradient(135deg, #ef5654, #81021f);
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(211, 47, 47, 0.3);
  transition: all 0.3s ease;
}

.pc-cross-h {
  width: 42px;
  height: 12px;
  transform: translate(-50%, -50%);
}

.pc-cross-v {
  width: 12px;
  height: 42px;
  transform: translate(-50%, -50%);
}

.pc-loc-card:hover .pc-cross-h,
.pc-loc-card:hover .pc-cross-v {
  background: linear-gradient(135deg, #ef5654, #ef5654);
  box-shadow: 0 4px 14px rgba(255, 112, 67, 0.5);
}

@keyframes crossBreath {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}

.pc-loc-card.pc-loc-checked .pc-cross-h,
.pc-loc-card.pc-loc-checked .pc-cross-v {
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  box-shadow: 0 2px 8px rgba(76, 175, 80, 0.3);
}

.pc-loc-info {
  flex: 1;
  min-width: 0;
  max-width: 100%;
  display: flex;
  flex-direction: column;
}

.pc-loc-name {
  font-size: 22px;
  color: #32181f;
  margin: 0 0 8px 0;
  font-weight: 700;
  transition: color 0.3s ease;
  word-break: break-word;
  overflow-wrap: break-word;
  line-height: 1.35;
}

.pc-loc-card:hover .pc-loc-name {
  color: #ef5654;
}

.pc-loc-card.pc-loc-checked:hover .pc-loc-name {
  color: #4caf50;
}

.pc-loc-meta {
  font-size: 13px;
  color: #79636a;
  margin-bottom: 12px;
  font-weight: 500;
  word-break: break-word;
  overflow-wrap: break-word;
  line-height: 1.55;
}

.pc-loc-rating {
  display: inline-block;
  margin-left: 8px;
  font-size: 12px;
  font-weight: 700;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  padding: 1px 8px;
  border-radius: 10px;
  vertical-align: middle;
}

.pc-loc-desc {
  font-size: 14px;
  color: #635057;
  line-height: 1.8;
  margin: 0 0 16px 0;
  word-break: break-word;
  overflow-wrap: break-word;
}

.pc-loc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pc-loc-tag {
  font-size: 12px;
  color: #ef5654;
  background: rgba(211, 47, 47, 0.1);
  padding: 6px 14px;
  border-radius: 20px;
  font-weight: 600;
  transition: all 0.3s ease;
}

.pc-loc-card:hover .pc-loc-tag {
  background: rgba(211, 47, 47, 0.18);
  transform: translateY(-1px);
}

.pc-loc-card.pc-loc-checked .pc-loc-tag {
  color: #4caf50;
  background: rgba(76, 175, 80, 0.12);
}

.pc-loc-card.pc-loc-checked:hover .pc-loc-tag {
  background: rgba(76, 175, 80, 0.22);
}

.pc-loc-status {
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 700;
  padding: 10px 18px;
  border-radius: 12px;
  white-space: nowrap;
  transition: all 0.4s ease;
  position: relative;
  overflow: hidden;
}

.pc-status-todo {
  color: #ef5654;
  background: linear-gradient(135deg, rgba(255, 112, 67, 0.1), rgba(255, 112, 67, 0.05));
  border: 2px solid rgba(255, 112, 67, 0.3);
}

.pc-loc-card:hover .pc-status-todo {
  background: linear-gradient(135deg, #ef5654, #ef5654);
  color: white;
  transform: translateX(4px);
  box-shadow: 0 6px 16px rgba(255, 112, 67, 0.35);
}

.pc-status-done {
  color: white;
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  box-shadow: 0 4px 14px rgba(76, 175, 80, 0.35);
  animation: checkedGlow 2.5s ease-in-out infinite;
}

@keyframes checkedGlow {
  0%, 100% { box-shadow: 0 4px 14px rgba(76, 175, 80, 0.35); }
  50% { box-shadow: 0 6px 22px rgba(76, 175, 80, 0.6); }
}

/* 路线说明区块 */
.pc-route-info {
  background: white;
  border-radius: 24px;
  padding: 36px;
  box-shadow: 0 4px 24px rgba(26, 35, 50, 0.08);
  position: relative;
  overflow: hidden;
}

.pc-route-info::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 250px;
  height: 3px;
  background: linear-gradient(90deg, transparent, #ef5654, transparent);
  opacity: 0.5;
}

.pc-info-title {
  font-size: 22px;
  font-weight: 800;
  color: #32181f;
  text-align: center;
  margin-bottom: 26px;
  letter-spacing: 1px;
}

.pc-route-document-note {
  margin: -14px 0 24px;
  color: #79636a;
  font-size: 12px;
  text-align: center;
}

.pc-info-steps {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

.pc-step-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  background: #fbf4eb;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.3s ease;
  border: 2px solid transparent;
  position: relative;
  overflow: hidden;
}

.pc-step-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 0;
  background: linear-gradient(90deg, rgba(211, 47, 47, 0.15), transparent);
  transition: width 0.3s ease;
}

.pc-step-item:hover {
  background: white;
  border-color: #ef5654;
  transform: translateX(6px);
  box-shadow: 0 6px 20px rgba(211, 47, 47, 0.12);
}

.pc-step-item:hover::before {
  width: 100%;
}

.pc-step-item.pc-step-checked {
  background: linear-gradient(135deg, rgba(76, 175, 80, 0.08), rgba(76, 175, 80, 0.03));
}

.pc-step-item.pc-step-checked:hover {
  border-color: #4caf50;
  background: white;
  box-shadow: 0 6px 20px rgba(76, 175, 80, 0.15);
}

.pc-step-number {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: 700;
  font-size: 15px;
  box-shadow: 0 4px 12px rgba(211, 47, 47, 0.3);
  transition: transform 0.3s ease;
  z-index: 1;
}

.pc-step-item:hover .pc-step-number {
  transform: rotate(360deg) scale(1.1);
}

.pc-step-item.pc-step-checked .pc-step-number {
  box-shadow: 0 4px 12px rgba(76, 175, 80, 0.4);
}

.pc-step-content {
  flex: 1;
  min-width: 0;
  z-index: 1;
}

.pc-step-name {
  font-size: 15px;
  font-weight: 700;
  color: #32181f;
  margin-bottom: 4px;
  transition: color 0.3s ease;
  word-break: break-word;
  overflow-wrap: break-word;
  line-height: 1.4;
}

.pc-step-item:hover .pc-step-name {
  color: #ef5654;
}

.pc-step-item.pc-step-checked:hover .pc-step-name {
  color: #4caf50;
}

.pc-step-place {
  font-size: 12px;
  color: #79636a;
  word-break: break-word;
  overflow-wrap: break-word;
}

.pc-step-status {
  flex-shrink: 0;
  font-size: 13px;
  color: #ef5654;
  font-weight: 600;
  transition: transform 0.3s ease;
  z-index: 1;
}

.pc-step-item.pc-step-checked .pc-step-status {
  color: #4caf50;
}

.pc-step-item:hover .pc-step-status {
  transform: translateX(4px);
}

/* AI 推荐页面 */
.pc-ai-card {
  background: white;
  border-radius: 24px;
  padding: 36px;
  box-shadow: 0 4px 24px rgba(26, 35, 50, 0.08);
  margin-bottom: 24px;
  position: relative;
  overflow: hidden;
}

.pc-ai-card-header {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  padding-bottom: 24px;
  margin-bottom: 24px;
  border-bottom: 2px solid #f3e8de;
}

.pc-ai-icon {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 18px;
  background: linear-gradient(135deg, #32181f, #ef5654);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  box-shadow: 0 8px 20px rgba(211, 47, 47, 0.25);
  animation: iconFloat 3s ease-in-out infinite;
}

@keyframes iconFloat {
  0%, 100% { transform: translateY(0) rotate(-2deg); }
  50% { transform: translateY(-6px) rotate(2deg); }
}

.pc-ai-header-text {
  flex: 1;
}

.pc-ai-title {
  font-size: 22px;
  color: #32181f;
  margin: 0 0 8px 0;
  font-weight: 800;
}

.pc-ai-subtitle {
  font-size: 14px;
  color: #79636a;
  margin: 0;
  line-height: 1.7;
}

.pc-preset-questions {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-bottom: 24px;
}

.pc-preset-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 20px;
  background: linear-gradient(135deg, #fbf4eb, #fbf4eb);
  border: 2px solid transparent;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.35s ease;
  position: relative;
  overflow: hidden;
}

.pc-preset-item::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(211, 47, 47, 0.06), transparent);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.pc-preset-item:hover {
  transform: translateY(-3px);
  border-color: #ef5654;
  background: white;
  box-shadow: 0 10px 28px rgba(211, 47, 47, 0.18);
}

.pc-preset-item:hover::before {
  opacity: 1;
}

.pc-preset-item.selected {
  border-color: #ef5654;
  background: linear-gradient(135deg, #feeee1, #f9e2d8);
  box-shadow: 0 8px 24px rgba(211, 47, 47, 0.2);
}

.pc-preset-item.loading {
  opacity: 0.7;
  pointer-events: none;
}

.pc-preset-emoji {
  font-size: 26px;
  flex-shrink: 0;
  transition: transform 0.3s ease;
}

.pc-preset-item:hover .pc-preset-emoji {
  transform: scale(1.25) rotate(-5deg);
}

.pc-preset-label {
  font-size: 14px;
  color: #32181f;
  font-weight: 600;
  line-height: 1.5;
  flex: 1;
}

.pc-preset-item:hover .pc-preset-label {
  color: #ef5654;
}

.pc-preset-spinner {
  width: 18px;
  height: 18px;
  border: 3px solid rgba(211, 47, 47, 0.2);
  border-top-color: #ef5654;
  border-radius: 50%;
  animation: spinSpin 0.8s linear infinite;
  flex-shrink: 0;
}

@keyframes spinSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.pc-custom-ask {
  margin-top: 8px;
  padding: 20px;
  background: linear-gradient(135deg, #fff9f5, #fff3e0);
  border-radius: 16px;
  border: 2px dashed #ffcc80;
  animation: customAskIn 0.5s ease-out;
}

@keyframes customAskIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.pc-custom-ask-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #5d4037;
}

.pc-ask-emoji {
  font-size: 18px;
}

.pc-custom-ask-input {
  display: flex;
  gap: 10px;
  align-items: stretch;
}

.pc-ask-textarea {
  flex: 1;
  min-height: 56px;
  padding: 12px 14px;
  background: #fff;
  border: 2px solid #ffe0b2;
  border-radius: 12px;
  font-size: 14px;
  font-family: inherit;
  color: #3e2723;
  line-height: 1.6;
  resize: vertical;
  transition: all 0.2s ease;
  outline: none;
}

.pc-ask-textarea::placeholder {
  color: #bca89a;
}

.pc-ask-textarea:focus {
  border-color: #ef5654;
  box-shadow: 0 0 0 4px rgba(211, 47, 47, 0.08);
  background: #fffaf5;
}

.pc-btn-ask-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 22px;
  min-width: 128px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.25s ease;
  box-shadow: 0 4px 12px rgba(211, 47, 47, 0.3);
  flex-shrink: 0;
}

.pc-btn-ask-submit:hover:not(:disabled) {
  background: linear-gradient(135deg, #81021f, #a61b1b);
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(211, 47, 47, 0.35);
}

.pc-btn-ask-submit:active:not(:disabled) {
  transform: translateY(0);
}

.pc-btn-ask-submit:disabled {
  background: #e0e0e0;
  color: #9e9e9e;
  cursor: not-allowed;
  box-shadow: none;
}

.pc-submit-arrow {
  font-size: 14px;
  line-height: 1;
}

.pc-submit-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spinSpin 0.8s linear infinite;
}

.pc-submit-text {
  font-size: 14px;
}

.pc-custom-ask-tip {
  margin-top: 10px;
  padding-left: 2px;
  font-size: 12px;
  color: #a1887f;
  line-height: 1.6;
}

/* AI 结果卡片 */
.pc-ai-result-card {
  background: linear-gradient(135deg, #fffaf3 0%, #fffaf5 100%);
  border: 2px solid rgba(211, 47, 47, 0.15);
}

.pc-ai-result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.pc-result-badge {
  display: inline-block;
  padding: 10px 22px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 1px;
  box-shadow: 0 6px 16px rgba(211, 47, 47, 0.3);
  animation: badgePop 0.4s ease-out;
}

@keyframes badgePop {
  from { transform: scale(0.8); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.pc-btn-refresh {
  padding: 10px 20px;
  background: transparent;
  color: #79636a;
  border: 2px solid #eadfd6;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.pc-btn-refresh:hover {
  color: #ef5654;
  border-color: #ef5654;
  background: rgba(211, 47, 47, 0.05);
}

.pc-ai-result-question {
  background: #fcf5ec;
  padding: 16px 20px;
  border-radius: 12px;
  margin-bottom: 28px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.pc-q-label {
  font-size: 13px;
  color: #79636a;
  font-weight: 600;
}

.pc-q-text {
  font-size: 14px;
  color: #32181f;
  font-weight: 700;
}

/* AI 步骤列表 */
.pc-ai-steps {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: 24px;
}

.pc-ai-step-item {
  display: flex;
  gap: 16px;
  padding: 22px 24px;
  background: white;
  border-radius: 18px;
  border: 2px solid #f5f5f5;
  transition: all 0.3s ease;
  animation: stepSlideIn 0.5s ease-out backwards;
  position: relative;
}

.pc-ai-step-item:nth-child(1) { animation-delay: 0.05s; }
.pc-ai-step-item:nth-child(2) { animation-delay: 0.15s; }
.pc-ai-step-item:nth-child(3) { animation-delay: 0.25s; }
.pc-ai-step-item:nth-child(4) { animation-delay: 0.35s; }
.pc-ai-step-item:nth-child(5) { animation-delay: 0.45s; }
.pc-ai-step-item:nth-child(6) { animation-delay: 0.55s; }

@keyframes stepSlideIn {
  from { opacity: 0; transform: translateX(-20px); }
  to { opacity: 1; transform: translateX(0); }
}

.pc-ai-step-item:hover {
  border-color: #ef5654;
  transform: translateX(4px);
  box-shadow: 0 10px 28px rgba(211, 47, 47, 0.15);
}

.pc-ai-step-index {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, #ef5654, #ef5654);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 800;
  box-shadow: 0 6px 14px rgba(211, 47, 47, 0.3);
}

.pc-ai-step-content {
  flex: 1;
  min-width: 0;
}

.pc-ai-step-name {
  font-size: clamp(12px, 2vw, 17px);
  color: #32181f;
  margin: 0 0 6px 0;
  font-weight: 700;
  transition: color 0.3s ease;
  word-break: break-word;
  overflow-wrap: break-word;
  line-height: 1.4;
}

.pc-ai-step-item:hover .pc-ai-step-name {
  color: #ef5654;
}

.pc-ai-step-meta {
  font-size: 12px;
  color: #ef5654;
  font-weight: 600;
  margin-bottom: 10px;
  letter-spacing: 0.5px;
  word-break: break-word;
  overflow-wrap: break-word;
}

.pc-ai-step-desc {
  font-size: 14px;
  color: #635057;
  line-height: 1.8;
  margin: 0 0 14px 0;
  word-break: break-word;
  overflow-wrap: break-word;
}

/* 通用区块样式 */
.pc-ai-step-section {
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  animation: sectionIn 0.4s ease-out backwards;
}

@keyframes sectionIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.pc-section-label {
  font-size: 12px;
  font-weight: 700;
  margin-bottom: 6px;
  letter-spacing: 0.5px;
}

.pc-section-text {
  font-size: 13px;
  color: #555;
  line-height: 1.7;
  margin: 0;
}

.pc-highlights-list, .pc-practical-list {
  margin: 0;
  padding-left: 20px;
}

.pc-highlights-list li, .pc-practical-list li {
  font-size: 13px;
  color: #444;
  line-height: 1.7;
  margin-bottom: 4px;
}

.pc-history-section {
  background: linear-gradient(135deg, #fffdf5, #fff8e1);
  border-left: 3px solid #d4a017;
}

.pc-highlights-section {
  background: linear-gradient(135deg, #f0f7ff, #e3f2fd);
  border-left: 3px solid #1976d2;
}

.pc-practical-section {
  background: linear-gradient(135deg, #f1fff5, #e8f5e9);
  border-left: 3px solid #388e3c;
}

.pc-history-section .pc-section-label { color: #b8860b; }
.pc-highlights-section .pc-section-label { color: #1565c0; }
.pc-practical-section .pc-section-label { color: #2e7d32; }

/* 最佳时间 & 门票 同行 */
.pc-time-ticket-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

.pc-time-ticket-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: #f8f9fa;
  border-radius: 10px;
  border: 1px solid #eee;
}

.pc-item-icon {
  font-size: 18px;
  flex-shrink: 0;
  margin-top: 2px;
}

.pc-item-content {
  flex: 1;
  min-width: 0;
}

.pc-item-label {
  font-size: 11px;
  color: #999;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 3px;
}

.pc-item-value {
  font-size: 12.5px;
  color: #333;
  line-height: 1.5;
  word-break: break-word;
}

/* 附近餐饮 & 打卡点 同行 */
.pc-food-photo-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

.pc-food-photo-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid;
}

.pc-food-item {
  background: #fffbf5;
  border-color: #ffe0b2;
}

.pc-photo-item {
  background: #fdf7ff;
  border-color: #e1bee7;
}

/* 快速贴士 chip */
.pc-ai-step-tips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pc-step-chip {
  font-size: 12px;
  padding: 5px 12px;
  background: rgba(211, 47, 47, 0.08);
  color: #ef5654;
  border-radius: 20px;
  font-weight: 500;
}

/* 原始文本内容区 */
.pc-ai-raw-content {
  background: #fcf5ec;
  padding: 24px;
  border-radius: 14px;
  margin-bottom: 24px;
}

.pc-ai-raw-text {
  font-size: 14px;
  color: #635057;
  line-height: 1.9;
  margin: 0;
  white-space: pre-wrap;
}

/* 路线生成过程 - PC */
.pc-ai-process {
  background: linear-gradient(135deg, #eef4ff, #e3ecff);
  border-left: 4px solid #5b6bff;
  border-radius: 12px;
  padding: 18px 22px;
  margin-bottom: 22px;
  animation: processIn 0.5s ease-out;
}

@keyframes processIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.pc-process-title {
  font-size: 14px;
  color: #283593;
  font-weight: 800;
  margin-bottom: 8px;
  letter-spacing: 0.5px;
}

.pc-process-text {
  font-size: 14px;
  color: #2c3e66;
  line-height: 1.85;
  margin: 0;
  word-break: break-word;
  white-space: pre-wrap;
}

.pc-process-cursor {
  display: inline-block;
  margin-left: 2px;
  color: #5b6bff;
  font-weight: 800;
  animation: cursorBlink 0.8s steps(2, start) infinite;
}

@keyframes cursorBlink {
  to { visibility: hidden; }
}

/* 摘要 */
.pc-ai-summary {
  background: linear-gradient(135deg, #fff8e1, #ffe9d9);
  padding: 22px 26px;
  border-radius: 16px;
  border-left: 5px solid #ff9800;
}

.pc-summary-title {
  font-size: 15px;
  color: #8a6d00;
  font-weight: 800;
  margin-bottom: 12px;
  letter-spacing: 0.5px;
}

.pc-summary-list {
  margin: 0;
  padding-left: 20px;
}

.pc-summary-list li {
  font-size: 14px;
  color: #5d4e00;
  line-height: 1.8;
  margin-bottom: 4px;
}

/* ==============================
   移动端样式
   ============================== */

/* 页面头部 */
.mobile-page-header {
  text-align: center;
  padding: 0 4px;
}

.mobile-page-header .mobile-page-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 7px 16px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1.5px solid rgba(211, 47, 47, 0.15);
  color: #ef5654;
  border-radius: 50px;
  font-size: clamp(10px, 2.5vw, 12px);
  font-weight: 700;
  letter-spacing: 1px;
  margin-bottom: 14px;
  box-shadow: 0 2px 10px rgba(211, 47, 47, 0.1);
}

.mobile-page-title {
  font-size: clamp(18px, 5.5vw, 24px);
  color: #32181f;
  margin: 0 0 10px 0;
  font-weight: 800;
  line-height: 1.3;
  word-break: break-word;
}

.mobile-page-subtitle {
  font-size: clamp(11px, 3vw, 13px);
  color: #9a858a;
  margin: 0 auto;
  line-height: 1.65;
  max-width: 100%;
  word-break: break-word;
}

/* Tab 切换 - 全宽度按钮样式 */
.mobile-tabs-wrap {
  display: flex;
  justify-content: center;
  margin-top: 4px;
  position: sticky;
  top: 0;
  z-index: 100;
  padding: 8px 0;
  background: rgba(248, 249, 250, 0.9);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.mobile-tabs {
  display: flex;
  width: 100%;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  padding: 5px;
  border-radius: 14px;
  box-shadow: 0 2px 12px rgba(26, 35, 50, 0.06), 0 0 0 1px rgba(211, 47, 47, 0.04);
  gap: 4px;
}

.mobile-tab-btn {
  flex: 1;
  padding: 11px 8px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #9a858a;
  font-size: clamp(12px, 3.5vw, 14px);
  font-weight: 600;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.mobile-tab-btn:active {
  background: rgba(211, 47, 47, 0.06);
  color: #ef5654;
  transform: scale(0.97);
}

.mobile-tab-btn.active {
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  box-shadow: 0 4px 12px rgba(211, 47, 47, 0.3);
}

/* 固定路线 - 单列紧凑卡片 */
.mobile-locations-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mobile-loc-card {
  background: #fffaf3;
  border-radius: 16px;
  padding: 16px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  border: 1.5px solid rgba(211, 47, 47, 0.06);
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(26, 35, 50, 0.04);
}

.mobile-loc-card:active {
  background: linear-gradient(135deg, #feeee1 0%, #fffaf3 100%);
  border-color: rgba(211, 47, 47, 0.12);
  transform: scale(0.99);
  box-shadow: 0 1px 8px rgba(211, 47, 47, 0.08);
}

.mobile-loc-card.mobile-loc-checked {
  border-color: rgba(76, 175, 80, 0.15);
  background: linear-gradient(135deg, rgba(76, 175, 80, 0.04) 0%, #fffaf3 100%);
}

.mobile-loc-number {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  min-width: 32px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  font-size: clamp(12px, 3.5vw, 14px);
  font-weight: 800;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(211, 47, 47, 0.25);
}

.mobile-loc-card.mobile-loc-checked .mobile-loc-number {
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  box-shadow: 0 2px 8px rgba(76, 175, 80, 0.3);
}

.mobile-loc-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.mobile-loc-name {
  font-size: clamp(13px, 4vw, 16px);
  color: #32181f;
  margin: 0 0 4px 0;
  font-weight: 700;
  word-break: break-word;
  line-height: 1.35;
}

.mobile-loc-meta {
  font-size: clamp(10px, 2.8vw, 12px);
  color: #79636a;
  margin-bottom: 6px;
  font-weight: 500;
  word-break: break-word;
  line-height: 1.4;
}

.mobile-loc-rating {
  display: inline-block;
  margin-left: 6px;
  font-size: clamp(9px, 2.5vw, 11px);
  font-weight: 700;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  padding: 1px 6px;
  border-radius: 8px;
}

.mobile-loc-desc {
  font-size: clamp(11px, 3vw, 13px);
  color: #7b676c;
  line-height: 1.65;
  margin: 0 0 8px 0;
  word-break: break-word;
}

.mobile-loc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mobile-loc-tag {
  font-size: clamp(9px, 2.5vw, 11px);
  color: #ef5654;
  background: rgba(211, 47, 47, 0.06);
  padding: 3px 10px;
  border-radius: 12px;
  font-weight: 600;
}

.mobile-loc-status {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  min-width: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  background: rgba(255, 112, 67, 0.1);
  color: #ef5654;
  margin-top: 2px;
}

.mobile-loc-card.mobile-loc-checked .mobile-loc-status {
  background: rgba(76, 175, 80, 0.15);
  color: #4caf50;
}

/* 路线说明 - 移动端列表样式 */
.mobile-route-info {
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 16px;
  padding: 18px 16px;
  box-shadow: 0 2px 12px rgba(26, 35, 50, 0.05), 0 0 0 1px rgba(211, 47, 47, 0.04);
  margin-top: 8px;
}

.mobile-info-title {
  font-size: clamp(12px, 3.5vw, 14px);
  font-weight: 800;
  color: #32181f;
  text-align: center;
  margin-bottom: 16px;
  letter-spacing: 0.5px;
}

.mobile-route-document-note {
  margin: -8px 0 14px;
  color: #79636a;
  font-size: 10px;
  text-align: center;
}

.mobile-info-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mobile-step-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  background: rgba(250, 251, 252, 0.8);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1.5px solid transparent;
}

.mobile-step-item:active {
  background: #feeee1;
  border-color: rgba(211, 47, 47, 0.1);
  transform: scale(0.99);
}

.mobile-step-item.mobile-step-checked {
  background: linear-gradient(135deg, rgba(76, 175, 80, 0.08), rgba(76, 175, 80, 0.03));
}

.mobile-step-number {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  min-width: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: 700;
  font-size: clamp(10px, 2.8vw, 12px);
  box-shadow: 0 2px 6px rgba(211, 47, 47, 0.25);
}

.mobile-step-item.mobile-step-checked .mobile-step-number {
  box-shadow: 0 2px 6px rgba(76, 175, 80, 0.3);
}

.mobile-step-content {
  flex: 1;
  min-width: 0;
}

.mobile-step-name {
  font-size: clamp(11px, 3.2vw, 13px);
  font-weight: 700;
  color: #32181f;
  margin-bottom: 2px;
  word-break: break-word;
  line-height: 1.35;
}

.mobile-step-place {
  font-size: clamp(9px, 2.5vw, 11px);
  color: #79636a;
  word-break: break-word;
  line-height: 1.4;
}

.mobile-step-status {
  flex-shrink: 0;
  font-size: 14px;
  color: #ef5654;
  font-weight: 600;
}

.mobile-step-item.mobile-step-checked .mobile-step-status {
  color: #4caf50;
}

/* AI 推荐页面 - 移动端 */
.mobile-ai-card {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 18px;
  padding: 18px 16px;
  box-shadow: 0 2px 16px rgba(26, 35, 50, 0.05), 0 0 0 1px rgba(211, 47, 47, 0.04);
  margin-bottom: 14px;
}

.mobile-ai-card-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1.5px solid #f3e8de;
  justify-content: center;
}

.mobile-ai-icon {
  font-size: clamp(18px, 5vw, 22px);
}

.mobile-ai-title {
  font-size: clamp(12px, 3.5vw, 15px);
  color: #32181f;
  font-weight: 800;
}

/* 预设问题 - 单列卡片 */
.mobile-preset-questions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.mobile-preset-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  background: linear-gradient(135deg, #fbf4eb, #fbf4eb);
  border: 1.5px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.mobile-preset-item:active {
  background: #feeee1;
  border-color: #f6c7bd;
  transform: scale(0.99);
}

.mobile-preset-item.selected {
  border-color: #ef5654;
  background: linear-gradient(135deg, #feeee1, #f9e2d8);
  box-shadow: 0 2px 8px rgba(211, 47, 47, 0.15);
}

.mobile-preset-item.loading {
  opacity: 0.7;
  pointer-events: none;
}

.mobile-preset-emoji {
  font-size: clamp(16px, 5vw, 20px);
  flex-shrink: 0;
}

.mobile-preset-label {
  font-size: clamp(11px, 3.2vw, 13px);
  color: #32181f;
  font-weight: 600;
  line-height: 1.45;
  flex: 1;
  word-break: break-word;
}

.mobile-preset-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(211, 47, 47, 0.2);
  border-top-color: #ef5654;
  border-radius: 50%;
  animation: spinSpin 0.8s linear infinite;
  flex-shrink: 0;
}

/* 自定义提问 - 移动端 */
.mobile-custom-ask {
  margin-top: 4px;
  padding: 12px;
  background: linear-gradient(135deg, #fff9f5, #fff3e0);
  border-radius: 12px;
  border: 1.5px dashed #ffcc80;
}

.mobile-custom-ask-label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  font-size: clamp(10px, 2.8vw, 12px);
  font-weight: 600;
  color: #5d4037;
}

.mobile-ask-textarea {
  width: 100%;
  min-height: 60px;
  padding: 10px 12px;
  background: #fff;
  border: 1.5px solid #ffe0b2;
  border-radius: 10px;
  font-size: clamp(11px, 3.2vw, 13px);
  font-family: inherit;
  color: #3e2723;
  line-height: 1.6;
  resize: vertical;
  outline: none;
  box-sizing: border-box;
  margin-bottom: 10px;
}

.mobile-ask-textarea::placeholder {
  color: #bca89a;
}

.mobile-ask-textarea:focus {
  border-color: #ef5654;
  box-shadow: 0 0 0 3px rgba(211, 47, 47, 0.08);
}

.mobile-btn-ask-submit {
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: clamp(12px, 3.5vw, 14px);
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 3px 10px rgba(211, 47, 47, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

.mobile-btn-ask-submit:active:not(:disabled) {
  background: linear-gradient(135deg, #81021f, #a61b1b);
  transform: scale(0.99);
}

.mobile-btn-ask-submit:disabled {
  background: #e0e0e0;
  color: #9e9e9e;
  cursor: not-allowed;
  box-shadow: none;
}

.mobile-submit-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spinSpin 0.8s linear infinite;
}

/* AI 结果 - 移动端 */
.mobile-ai-result-card {
  background: linear-gradient(135deg, #fffaf3 0%, #fffaf5 100%);
  border: 1.5px solid rgba(211, 47, 47, 0.15);
}

.mobile-ai-result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  gap: 10px;
}

.mobile-result-badge {
  padding: 6px 14px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  border-radius: 8px;
  font-size: clamp(10px, 2.8vw, 12px);
  font-weight: 700;
  letter-spacing: 0.5px;
  box-shadow: 0 2px 8px rgba(211, 47, 47, 0.25);
}

.mobile-btn-refresh {
  padding: 6px 12px;
  background: transparent;
  color: #79636a;
  border: 1.5px solid #eadfd6;
  border-radius: 8px;
  font-size: clamp(10px, 2.8vw, 12px);
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.mobile-btn-refresh:active {
  color: #ef5654;
  border-color: #ef5654;
  background: rgba(211, 47, 47, 0.05);
}

.mobile-ai-result-question {
  background: #fcf5ec;
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 14px;
}

.mobile-q-text {
  font-size: clamp(11px, 3vw, 13px);
  color: #32181f;
  font-weight: 700;
  word-break: break-word;
  line-height: 1.5;
}

/* AI 步骤列表 - 移动端 */
.mobile-ai-steps {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 14px;
}

.mobile-ai-step-item {
  padding: 14px;
  background: white;
  border-radius: 12px;
  border: 1.5px solid #f5f5f5;
  transition: all 0.2s ease;
}

.mobile-ai-step-top {
  display: flex;
  gap: 10px;
  margin-bottom: 8px;
}

.mobile-ai-step-index {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  min-width: 32px;
  border-radius: 8px;
  background: linear-gradient(135deg, #ef5654, #ef5654);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: clamp(12px, 3.5vw, 14px);
  font-weight: 800;
  box-shadow: 0 2px 6px rgba(211, 47, 47, 0.25);
}

.mobile-ai-step-title {
  flex: 1;
  min-width: 0;
}

.mobile-ai-step-name {
  font-size: clamp(12px, 3.5vw, 15px);
  color: #32181f;
  margin: 0 0 3px 0;
  font-weight: 700;
  word-break: break-word;
  line-height: 1.35;
}

.mobile-ai-step-meta {
  font-size: clamp(10px, 2.8vw, 11px);
  color: #ef5654;
  font-weight: 600;
  letter-spacing: 0.3px;
  word-break: break-word;
  line-height: 1.4;
}

.mobile-ai-step-desc {
  font-size: clamp(11px, 3vw, 13px);
  color: #635057;
  line-height: 1.65;
  margin: 0 0 10px 0;
  word-break: break-word;
}

/* 时间/门票 - 移动端 */
.mobile-time-ticket-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 10px;
}

.mobile-time-ticket-item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #eee;
}

.mobile-time-ticket-item span:first-child {
  font-size: clamp(12px, 3.5vw, 14px);
  flex-shrink: 0;
  margin-top: 0;
}

.mobile-item-value {
  font-size: clamp(10px, 2.8vw, 12px);
  color: #333;
  line-height: 1.5;
  word-break: break-word;
}

/* 附近餐饮/拍照点 - 移动端 */
.mobile-food-photo-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 10px;
}

.mobile-food-photo-item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid;
}

.mobile-food-photo-item.mobile-food-item {
  background: #fffbf5;
  border-color: #ffe0b2;
}

.mobile-food-photo-item.mobile-photo-item {
  background: #fdf7ff;
  border-color: #e1bee7;
}

.mobile-food-photo-item span:first-child {
  font-size: clamp(12px, 3.5vw, 14px);
  flex-shrink: 0;
}

/* 路线生成过程 - 移动端 */
.mobile-ai-process {
  background: linear-gradient(135deg, #eef4ff, #e3ecff);
  border-left: 3px solid #5b6bff;
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 12px;
}

.mobile-process-title {
  font-size: clamp(11px, 3vw, 13px);
  color: #283593;
  font-weight: 800;
  margin-bottom: 6px;
  letter-spacing: 0.3px;
}

.mobile-process-text {
  font-size: clamp(11px, 3vw, 13px);
  color: #2c3e66;
  line-height: 1.7;
  margin: 0;
  word-break: break-word;
  white-space: pre-wrap;
}

.mobile-process-cursor {
  display: inline-block;
  margin-left: 2px;
  color: #5b6bff;
  font-weight: 800;
  animation: cursorBlink 0.8s steps(2, start) infinite;
}

/* AI 原始内容 - 移动端 */
.mobile-ai-raw-content {
  background: #fcf5ec;
  padding: 14px;
  border-radius: 10px;
  margin-bottom: 14px;
}

.mobile-ai-raw-text {
  font-size: clamp(11px, 3vw, 13px);
  color: #635057;
  line-height: 1.8;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

/* AI 摘要 - 移动端 */
.mobile-ai-summary {
  background: linear-gradient(135deg, #fff8e1, #ffe9d9);
  padding: 14px;
  border-radius: 10px;
  border-left: 3px solid #ff9800;
}

.mobile-summary-title {
  font-size: clamp(11px, 3.2vw, 13px);
  color: #8a6d00;
  font-weight: 800;
  margin-bottom: 8px;
  letter-spacing: 0.3px;
}

.mobile-summary-list {
  margin: 0;
  padding-left: 18px;
}

.mobile-summary-list li {
  font-size: clamp(10px, 2.8vw, 12px);
  color: #5d4e00;
  line-height: 1.7;
  margin-bottom: 3px;
  word-break: break-word;
}

/* ==============================
   弹窗 - 通用（PC + 移动端适配）
   ============================== */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 26, 43, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
  backdrop-filter: blur(10px);
  animation: fadeIn 0.25s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.modal-card {
  background: white;
  border-radius: 24px;
  max-width: 580px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.4);
  animation: slideUp 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes slideUp {
  from { transform: translateY(60px) scale(0.92); opacity: 0; }
  to { transform: translateY(0) scale(1); opacity: 1; }
}

.modal-image {
  position: relative;
  aspect-ratio: 16 / 9;
  background: linear-gradient(135deg, var(--accent-color), #ef5654);
  overflow: hidden;
}

.modal-image::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: radial-gradient(circle at 70% 30%, rgba(255,255,255,0.15), transparent 50%);
}

.modal-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  position: relative;
  z-index: 1;
}

.modal-image-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}

.placeholder-badge {
  padding: 14px 32px;
  background: rgba(255, 255, 255, 0.95);
  color: var(--accent-color);
  border-radius: 12px;
  font-weight: 700;
  font-size: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.modal-category {
  position: absolute;
  top: 20px;
  left: 20px;
  background: white;
  color: var(--accent-color);
  padding: 8px 20px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  z-index: 2;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.modal-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.95);
  color: #32181f;
  font-size: 28px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  line-height: 1;
  z-index: 2;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.modal-close:hover {
  background: #ef5654;
  color: white;
  transform: rotate(90deg) scale(1.1);
}

.modal-close:active {
  background: #81021f;
  color: white;
  transform: scale(0.95);
}

.modal-body {
  padding: 32px 36px;
}

.modal-title {
  font-size: 28px;
  color: #32181f;
  margin: 0 0 12px 0;
  font-weight: 800;
  word-break: break-word;
  line-height: 1.3;
}

.modal-place {
  color: #79636a;
  font-size: 15px;
  margin-bottom: 22px;
  font-weight: 500;
}

.modal-desc {
  font-size: 15px;
  color: #635057;
  line-height: 1.9;
  margin: 0 0 24px 0;
  word-break: break-word;
}

.modal-history {
  background: linear-gradient(135deg, #fff8e1, #ffecb3);
  padding: 18px 20px;
  border-radius: 14px;
  margin-bottom: 22px;
  border-left: 4px solid #ff9800;
  position: relative;
  overflow: hidden;
}

.modal-history::before {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 50%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
  animation: modalSweep 4s ease-in-out infinite;
}

@keyframes modalSweep {
  0% { left: -100%; }
  50%, 100% { left: 200%; }
}

.history-label {
  font-size: 13px;
  color: #8a6d00;
  font-weight: 700;
  margin-bottom: 8px;
  letter-spacing: 0.5px;
  position: relative;
  z-index: 1;
}

.history-text {
  font-size: 14px;
  color: #5d4e00;
  line-height: 1.8;
  position: relative;
  z-index: 1;
  word-break: break-word;
}

.modal-highlights {
  margin-bottom: 24px;
}

.highlights-label {
  font-size: 13px;
  font-weight: 700;
  color: #79636a;
  margin-bottom: 14px;
  letter-spacing: 0.5px;
}

.highlights-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.highlight-item {
  font-size: 13px;
  color: var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 10%, transparent);
  padding: 8px 16px;
  border-radius: 20px;
  font-weight: 600;
  transition: all 0.3s ease;
  word-break: break-word;
}

.highlight-item:hover {
  transform: translateY(-2px);
  background: color-mix(in srgb, var(--accent-color) 20%, transparent);
}

.highlight-item:active {
  transform: translateY(0);
}

/* ==============================
   地点评价与打分
   ============================== */
.modal-reviews {
  margin-bottom: 24px;
  padding: 18px 20px;
  background: #fbf4eb;
  border-radius: 14px;
  border: 1.5px solid #f4ece4;
}

.reviews-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.reviews-head-left {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.reviews-title {
  font-size: 14px;
  font-weight: 800;
  color: #32181f;
}

.reviews-count {
  font-size: 12px;
  color: #a08e92;
}

.reviews-head-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.reviews-avg {
  font-size: 16px;
  font-weight: 800;
  color: #ff9800;
}

/* 各星级分布 */
.reviews-dist {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 16px;
  padding-bottom: 14px;
  border-bottom: 1px dashed #eadfd6;
}

.dist-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dist-star {
  flex-shrink: 0;
  width: 26px;
  font-size: 11px;
  color: #a08e92;
  text-align: right;
}

.dist-track {
  flex: 1;
  height: 6px;
  background: #f4ece4;
  border-radius: 4px;
  overflow: hidden;
}

.dist-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #ffb400, #ff9800);
  border-radius: 4px;
  transition: width 0.4s ease;
}

.dist-num {
  flex-shrink: 0;
  width: 20px;
  font-size: 11px;
  color: #a08e92;
  text-align: right;
}

/* 写评价表单 */
.review-form {
  padding: 14px;
  background: #fff;
  border-radius: 12px;
  border: 1.5px solid #f5d8cd;
  margin-bottom: 16px;
}

.review-form-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.review-form-label {
  font-size: 12.5px;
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
  padding: 10px 12px;
  font-size: 13px;
  font-family: inherit;
  color: #32181f;
  line-height: 1.65;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  margin-bottom: 10px;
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
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s ease;
}

.review-submit:hover:not(:disabled) {
  background: linear-gradient(135deg, #81021f, #a61b1b);
}

.review-submit:disabled {
  background: #e0e0e0;
  color: #9e9e9e;
  cursor: not-allowed;
}

/* 已评价 / 游客提示 */
.review-mine-tip,
.review-guest-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.55;
  margin-bottom: 16px;
}

.review-mine-tip {
  background: rgba(76, 175, 80, 0.08);
  border: 1.5px solid rgba(76, 175, 80, 0.2);
  color: #2e7d32;
}

.review-mine-tip strong {
  color: #1b5e20;
}

.mine-avatar {
  width: 24px;
  height: 24px;
  min-width: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
  color: #fff;
}

.review-guest-tip {
  background: rgba(120, 144, 156, 0.08);
  border: 1.5px dashed rgba(120, 144, 156, 0.3);
  color: #607d8b;
}

/* 评论列表 */
.review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.review-item {
  padding-top: 12px;
  border-top: 1px solid #f3e8de;
}

.review-item:first-child {
  padding-top: 0;
  border-top: none;
}

.review-item-head {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.review-avatar {
  width: 22px;
  height: 22px;
  min-width: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  flex-shrink: 0;
  color: #fff;
}

.review-user {
  font-size: 12.5px;
  font-weight: 700;
  color: #32181f;
}

.review-star-tag {
  font-size: 9.5px;
  font-weight: 700;
  color: #b7791f;
  background: rgba(249, 168, 37, 0.16);
  padding: 1px 5px;
  border-radius: 7px;
}

.review-time {
  font-size: 11px;
  color: #9a858a;
  margin-left: auto;
}

.review-del {
  border: none;
  background: none;
  color: #ef5654;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
  font-family: inherit;
  transition: background 0.2s ease;
}

.review-del:hover {
  background: rgba(211, 47, 47, 0.08);
}

.review-content {
  font-size: 12.5px;
  color: #635057;
  line-height: 1.7;
  margin: 0;
  word-break: break-word;
}

.review-empty {
  padding: 18px 0;
  text-align: center;
  font-size: 12.5px;
  color: #9a858a;
}

.modal-note-box {
  background: linear-gradient(135deg, #e8f5e9, #c8e6c9);
  padding: 20px;
  border-radius: 14px;
  border-left: 4px solid #4caf50;
}

.modal-note-box .note-label {
  font-size: 13px;
  color: #2e7d32;
  font-weight: 700;
  margin-bottom: 10px;
}

.modal-note-box .note-content {
  font-size: 15px;
  color: #1b5e20;
  line-height: 1.7;
  margin-bottom: 10px;
  word-break: break-word;
}

.modal-note-box .note-time {
  font-size: 12px;
  color: #558b2f;
  font-weight: 500;
}

.modal-note-input {
  background: #fcf5ec;
  padding: 20px;
  border-radius: 14px;
}

.modal-note-input .note-label {
  font-size: 13px;
  color: #635057;
  font-weight: 700;
  margin-bottom: 12px;
}

.note-input {
  width: 100%;
  box-sizing: border-box;
  border: 2px solid #e0e7ff;
  border-radius: 12px;
  padding: 14px 16px;
  font-size: 14px;
  color: #32181f;
  font-family: inherit;
  resize: vertical;
  background: white;
  transition: all 0.3s ease;
  line-height: 1.7;
}

.note-input:focus {
  outline: none;
  border-color: #ef5654;
  box-shadow: 0 0 0 4px rgba(211, 47, 47, 0.1);
}

.modal-footer {
  padding: 24px 36px 36px;
}

.btn-checkin {
  width: 100%;
  padding: 16px 32px;
  background: linear-gradient(135deg, #ef5654, #81021f);
  color: white;
  border: none;
  border-radius: 14px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 6px 20px rgba(211, 47, 47, 0.35);
  position: relative;
  overflow: hidden;
}

.btn-checkin::before {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
  animation: btnShine 2.5s ease-in-out infinite;
}

@keyframes btnShine {
  0% { left: -100%; }
  50%, 100% { left: 100%; }
}

.btn-checkin:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 30px rgba(211, 47, 47, 0.5);
}

.btn-checkin:active {
  transform: translateY(0);
  background: linear-gradient(135deg, #81021f, #a61b1b);
}

.btn-checked {
  width: 100%;
  padding: 16px 32px;
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  color: white;
  border: none;
  border-radius: 14px;
  font-size: 16px;
  font-weight: 700;
  cursor: not-allowed;
  box-shadow: 0 6px 20px rgba(76, 175, 80, 0.35);
}

/* 弹窗 - 移动端适配 */
@media (max-width: 768px) {
  .modal-overlay {
    padding: 0;
    align-items: flex-end;
    background: rgba(15, 26, 43, 0.85);
  }

  .modal-card {
    max-width: 100%;
    max-height: 92vh;
    border-radius: 20px 20px 0 0;
    box-shadow: 0 -8px 40px rgba(0, 0, 0, 0.3);
    animation: slideUpMobile 0.35s ease-out;
  }

  @keyframes slideUpMobile {
    from { transform: translateY(100%); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
  }

  .modal-image {
    aspect-ratio: 16 / 10;
  }

  .modal-category {
    top: 14px;
    left: 14px;
    padding: 6px 14px;
    font-size: clamp(10px, 2.8vw, 12px);
    border-radius: 8px;
  }

  .modal-close {
    top: 12px;
    right: 12px;
    width: 36px;
    height: 36px;
    font-size: 24px;
  }

  .modal-body {
    padding: 20px 18px;
  }

  .modal-title {
    font-size: clamp(18px, 5.5vw, 22px);
    margin-bottom: 10px;
  }

  .modal-place {
    font-size: clamp(12px, 3.5vw, 14px);
    margin-bottom: 16px;
  }

  .modal-desc {
    font-size: clamp(12px, 3.5vw, 14px);
    line-height: 1.75;
    margin-bottom: 18px;
  }

  .modal-history {
    padding: 14px 16px;
    margin-bottom: 18px;
    border-radius: 12px;
    border-left-width: 3px;
  }

  .history-label {
    font-size: clamp(11px, 3vw, 13px);
    margin-bottom: 6px;
  }

  .history-text {
    font-size: clamp(11px, 3.2vw, 13px);
    line-height: 1.7;
  }

  .modal-highlights {
    margin-bottom: 18px;
  }

  /* 评价区 - 移动端 */
  .modal-reviews {
    padding: 14px;
    margin-bottom: 18px;
    border-radius: 12px;
  }

  .reviews-head {
    margin-bottom: 12px;
  }

  .reviews-title {
    font-size: clamp(12px, 3.5vw, 14px);
  }

  .reviews-count {
    font-size: clamp(10px, 2.8vw, 12px);
  }

  .reviews-avg {
    font-size: clamp(14px, 4vw, 16px);
  }

  .dist-star,
  .dist-num {
    font-size: clamp(9px, 2.6vw, 11px);
  }

  .review-form {
    padding: 12px;
    margin-bottom: 14px;
  }

  .review-form-label {
    font-size: clamp(11px, 3vw, 12.5px);
  }

  .review-textarea {
    font-size: clamp(12px, 3.5vw, 13px);
    padding: 9px 11px;
  }

  .review-submit {
    padding: 11px;
    font-size: clamp(12px, 3.5vw, 13px);
  }

  .review-mine-tip,
  .review-guest-tip {
    font-size: clamp(11px, 3vw, 12.5px);
    padding: 10px 12px;
    margin-bottom: 14px;
  }

  .review-user {
    font-size: clamp(11px, 3.2vw, 13px);
  }

  .review-time {
    font-size: clamp(9px, 2.6vw, 11px);
  }

  .review-content {
    font-size: clamp(11px, 3.2vw, 13px);
  }

  .review-empty {
    font-size: clamp(11px, 3vw, 12.5px);
    padding: 14px 0;
  }

  .highlights-label {
    font-size: clamp(11px, 3vw, 13px);
    margin-bottom: 10px;
  }

  .highlights-list {
    gap: 8px;
  }

  .highlight-item {
    font-size: clamp(11px, 3vw, 13px);
    padding: 6px 12px;
    border-radius: 16px;
  }

  .modal-note-box {
    padding: 14px 16px;
    border-radius: 12px;
  }

  .modal-note-box .note-label {
    font-size: clamp(11px, 3vw, 13px);
    margin-bottom: 8px;
  }

  .modal-note-box .note-content {
    font-size: clamp(12px, 3.5vw, 14px);
    line-height: 1.6;
  }

  .modal-note-box .note-time {
    font-size: clamp(10px, 2.8vw, 12px);
  }

  .modal-note-input {
    padding: 14px 16px;
    border-radius: 12px;
  }

  .modal-note-input .note-label {
    font-size: clamp(11px, 3vw, 13px);
    margin-bottom: 10px;
  }

  .note-input {
    padding: 12px 14px;
    font-size: clamp(12px, 3.5vw, 14px);
    border-radius: 10px;
    line-height: 1.65;
  }

  .modal-footer {
    padding: 16px 18px 28px;
  }

  .btn-checkin,
  .btn-checked {
    padding: 14px 24px;
    font-size: clamp(13px, 3.8vw, 15px);
    border-radius: 12px;
  }

  .btn-checkin:hover {
    transform: translateY(-1px);
  }
}

@media (max-width: 480px) {
  .modal-card {
    max-height: 95vh;
  }

  .modal-image {
    aspect-ratio: 16 / 9;
  }

  .modal-body {
    padding: 16px 14px;
  }

  .modal-footer {
    padding: 14px 14px 22px;
  }

  .modal-history {
    padding: 12px 14px;
  }

  .modal-note-box,
  .modal-note-input {
    padding: 12px 14px;
  }
}

/* 统一视觉语言 */
.pc-page-header,
.mobile-page-header {
  position: relative;
  overflow: hidden;
  padding: 30px 24px;
  border: 1px solid rgba(150, 47, 63, 0.09);
  border-radius: 26px;
  background:
    radial-gradient(circle at 90% 8%, rgba(255, 255, 255, 0.9) 0 8%, transparent 8.3%),
    radial-gradient(circle at 88% 25%, rgba(197, 34, 55, 0.07), transparent 22%),
    linear-gradient(135deg, #fef5ea 0%, #fcefe5 54%, #f1d4c8 100%);
  box-shadow: 0 16px 42px rgba(101, 35, 48, 0.07);
}

.pc-page-header::after,
.mobile-page-header::after {
  content: '';
  position: absolute;
  right: -38px;
  bottom: -62px;
  width: 150px;
  height: 150px;
  border: 1px solid rgba(197, 34, 55, 0.1);
  border-radius: 50%;
  pointer-events: none;
}

.pc-page-badge,
.mobile-page-header .mobile-page-badge {
  position: relative;
  z-index: 1;
  padding: 7px 16px;
  border: 1px solid rgba(197, 34, 55, 0.12);
  background: rgba(255, 255, 255, 0.8);
  box-shadow: 0 5px 14px rgba(102, 35, 48, 0.06);
  animation: none;
}

.pc-page-title,
.mobile-page-title {
  position: relative;
  z-index: 1;
  color: #32181f;
  letter-spacing: -0.8px;
  background: none;
  -webkit-text-fill-color: currentColor;
  animation: none;
}

.pc-page-subtitle,
.mobile-page-subtitle {
  position: relative;
  z-index: 1;
  color: #746469;
}

.pc-tabs,
.mobile-tabs {
  border: 1px solid rgba(135, 62, 75, 0.08);
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 9px 26px rgba(49, 34, 39, 0.07);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.pc-tab-btn.active,
.mobile-tab-btn.active {
  background: linear-gradient(135deg, #ef5654, #81021f);
  box-shadow: 0 7px 18px rgba(151, 25, 44, 0.22);
}

.mobile-tabs-wrap {
  top: calc(62px + env(safe-area-inset-top, 0px));
  margin-inline: -5px;
  padding: 9px 5px;
  background: linear-gradient(180deg, rgba(247, 245, 243, 0.97), rgba(247, 245, 243, 0.84));
}

.pc-loc-card,
.mobile-loc-card,
.pc-ai-card,
.mobile-ai-card,
.mobile-route-info {
  border-color: rgba(140, 64, 77, 0.1);
  box-shadow: 0 10px 30px rgba(45, 32, 37, 0.055);
}

.pc-loc-card {
  border-width: 1px;
  border-radius: 22px;
}

.pc-loc-card:hover {
  transform: translateY(-3px);
  border-color: rgba(197, 34, 55, 0.28);
  box-shadow: 0 16px 38px rgba(112, 34, 49, 0.1);
}

.mobile-loc-card {
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.96);
}

.mobile-loc-number,
.mobile-step-number {
  background: linear-gradient(145deg, #cb2a40, #95172a);
}

.mobile-loc-tag,
.pc-loc-tag {
  border: 1px solid rgba(197, 34, 55, 0.08);
}

.pc-ai-card,
.mobile-ai-card {
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.94);
}

.pc-preset-item,
.mobile-preset-item,
.pc-custom-ask,
.mobile-custom-ask {
  border-color: rgba(131, 105, 111, 0.09);
  background: linear-gradient(145deg, #fff8f0, #fbf7f6);
}

.pc-preset-item.selected,
.mobile-preset-item.selected {
  border-color: rgba(197, 34, 55, 0.2);
  background: #fae9df;
}

.pc-btn-ask-submit,
.mobile-btn-ask-submit,
.btn-checkin {
  background: linear-gradient(135deg, #ef5654, #81021f);
}

.modal-card {
  border-radius: 24px;
  border: 1px solid rgba(130, 64, 75, 0.09);
}

@media (max-width: 768px) {
  .routes-page {
    gap: 20px;
    padding-top: 16px;
  }

  .mobile-page-header {
    padding: 24px 17px;
    border-radius: 24px;
    text-align: left;
  }

  .mobile-page-badge {
    margin-bottom: 11px;
  }

  .mobile-page-title {
    font-size: clamp(21px, 6vw, 27px);
    line-height: 1.28;
  }

  .mobile-page-subtitle {
    font-size: 11px;
    line-height: 1.7;
  }

  .mobile-tabs {
    border-radius: 17px;
  }

  .mobile-tab-btn {
    border-radius: 12px;
  }
}

/* 地点详情的进入与退出动画 */
.modal-card {
  animation: none;
}

.route-detail-enter-active,
.route-detail-leave-active {
  transition: opacity 0.24s ease;
}

.route-detail-enter-active .modal-card {
  transition:
    transform 0.34s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.24s ease;
}

.route-detail-leave-active .modal-card {
  transition:
    transform 0.24s cubic-bezier(0.4, 0, 1, 1),
    opacity 0.18s ease;
}

.route-detail-enter-from,
.route-detail-leave-to {
  opacity: 0;
}

.route-detail-enter-from .modal-card {
  opacity: 0;
  transform: translateY(24px) scale(0.965);
}

.route-detail-leave-to .modal-card {
  opacity: 0;
  transform: translateY(18px) scale(0.975);
}

@media (prefers-reduced-motion: reduce) {
  .route-detail-enter-active,
  .route-detail-leave-active,
  .route-detail-enter-active .modal-card,
  .route-detail-leave-active .modal-card {
    transition-duration: 0.01ms;
  }
}

/* AI route generation progress */
#app .route-ai-loading-card {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 26px;
  border: 1px solid var(--apple-separator);
  border-radius: 24px;
  background:
    radial-gradient(circle at 92% 0%, rgba(239, 86, 84, 0.14), transparent 34%),
    radial-gradient(circle at 8% 110%, rgba(129, 2, 31, 0.08), transparent 34%),
    linear-gradient(145deg, var(--apple-surface-solid), var(--rc-cream));
  box-shadow:
    0 1px 1px rgba(255, 255, 255, 0.035) inset,
    0 18px 42px rgba(37, 18, 24, 0.1);
  color: var(--apple-ink);
}

.route-loading-glow {
  position: absolute;
  top: -120px;
  right: -80px;
  z-index: -1;
  width: 280px;
  height: 280px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(239, 86, 84, 0.16), transparent 66%);
  filter: blur(5px);
  animation: routeLoadingGlow 3.2s ease-in-out infinite;
}

.route-loading-header {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) auto;
  align-items: center;
  gap: 15px;
}

.route-loading-visual {
  position: relative;
  width: 54px;
  height: 54px;
  display: grid;
  place-items: center;
}

.route-loading-orbit {
  position: absolute;
  inset: 2px;
  border: 1px solid rgba(239, 86, 84, 0.24);
  border-top-color: var(--palette-silver-red);
  border-radius: 50%;
  box-shadow: 0 0 24px rgba(239, 86, 84, 0.1);
  animation: routeLoadingOrbit 2.8s linear infinite;
}

.route-loading-orbit::after {
  content: "";
  position: absolute;
  top: 1px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--palette-silver-red);
  box-shadow: 0 0 9px rgba(239, 86, 84, 0.58);
}

.route-loading-orb {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 13px;
  background: linear-gradient(145deg, var(--palette-silver-red), var(--palette-burgundy));
  color: var(--palette-lotus-white);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.2) inset,
    0 8px 20px rgba(129, 2, 31, 0.2);
  animation: routeLoadingPulse 1.8s ease-in-out infinite;
}

#app .route-loading-copy {
  min-width: 0;
}

.route-loading-eyebrow {
  display: block;
  margin-bottom: 3px;
  color: var(--palette-silver-red);
  font-size: 8.5px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

#app .route-loading-copy h3 {
  margin: 0;
  color: var(--apple-ink);
  font-size: 18px;
  font-weight: 720;
  letter-spacing: -0.025em;
}

.route-loading-copy p {
  margin-top: 3px;
  color: var(--apple-secondary);
  font-size: 10.5px;
  line-height: 1.55;
}

.route-loading-live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid rgba(239, 86, 84, 0.16);
  border-radius: 999px;
  background: rgba(239, 86, 84, 0.08);
  color: var(--apple-secondary);
  font-size: 8.5px;
  font-weight: 680;
  white-space: nowrap;
}

.route-loading-live i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--palette-silver-red);
  box-shadow: 0 0 0 0 rgba(239, 86, 84, 0.28);
  animation: routeLoadingDot 1.6s ease-out infinite;
}

.route-loading-progress-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20px 0 7px;
  color: var(--apple-tertiary);
  font-size: 9px;
  font-weight: 600;
}

.route-loading-progress-row strong {
  color: var(--palette-silver-red);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.route-loading-track {
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(129, 2, 31, 0.075);
}

.route-loading-track > span {
  position: relative;
  display: block;
  height: 100%;
  min-width: 8%;
  overflow: hidden;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--palette-burgundy), var(--palette-silver-red));
  box-shadow: 0 0 12px rgba(239, 86, 84, 0.25);
  transition: width 0.55s cubic-bezier(0.16, 1, 0.3, 1);
}

.route-loading-track > span::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.48), transparent);
  transform: translateX(-100%);
  animation: routeLoadingShimmer 1.6s ease-in-out infinite;
}

.route-loading-steps {
  display: grid;
  gap: 5px;
  margin: 17px 0 0;
  padding: 0;
  list-style: none;
}

.route-loading-step {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  min-height: 43px;
  padding: 7px 10px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: var(--apple-tertiary);
  transition:
    border-color 0.25s ease,
    background 0.25s ease,
    color 0.25s ease;
}

.route-loading-step.active {
  border-color: rgba(239, 86, 84, 0.2);
  background: rgba(239, 86, 84, 0.075);
  color: var(--apple-ink);
}

.route-loading-step.done {
  color: var(--apple-secondary);
}

.route-loading-step-icon {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(129, 2, 31, 0.08);
  border-radius: 9px;
  background: rgba(129, 2, 31, 0.035);
  color: var(--apple-tertiary);
}

.route-loading-step.done .route-loading-step-icon {
  border-color: rgba(76, 175, 80, 0.15);
  background: rgba(76, 175, 80, 0.1);
  color: #4caf50;
}

.route-loading-step.active .route-loading-step-icon {
  border-color: rgba(255, 255, 255, 0.14);
  background: linear-gradient(145deg, #f66c68, var(--palette-silver-red));
  color: var(--palette-burgundy-deep);
  box-shadow: 0 5px 13px rgba(129, 2, 31, 0.13);
}

.route-loading-step-copy {
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.route-loading-step-copy strong {
  color: inherit;
  font-size: 10.5px;
  font-weight: 620;
  line-height: 1.45;
}

.route-loading-step.active .route-loading-step-copy strong {
  color: var(--apple-ink);
  font-weight: 700;
}

.route-loading-step-copy small {
  flex-shrink: 0;
  color: var(--apple-tertiary);
  font-size: 8.5px;
}

.route-loading-step.active .route-loading-step-copy small {
  color: var(--palette-silver-red);
}

.route-loading-wave {
  height: 13px;
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
}

.route-loading-wave i {
  width: 2px;
  height: 5px;
  border-radius: 2px;
  background: var(--palette-silver-red);
  animation: routeLoadingWave 0.8s ease-in-out infinite alternate;
}

.route-loading-wave i:nth-child(2) {
  height: 9px;
  animation-delay: 0.13s;
}

.route-loading-wave i:nth-child(3) {
  height: 6px;
  animation-delay: 0.26s;
}

.route-loading-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 13px;
  padding-top: 11px;
  border-top: 1px solid rgba(129, 2, 31, 0.07);
  color: var(--apple-tertiary);
  font-size: 8.5px;
}

.route-loading-foot span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

@keyframes routeLoadingOrbit {
  to { transform: rotate(360deg); }
}

@keyframes routeLoadingPulse {
  0%, 100% { transform: scale(0.94); }
  50% { transform: scale(1); }
}

@keyframes routeLoadingDot {
  0% { box-shadow: 0 0 0 0 rgba(239, 86, 84, 0.34); }
  70%, 100% { box-shadow: 0 0 0 7px rgba(239, 86, 84, 0); }
}

@keyframes routeLoadingShimmer {
  60%, 100% { transform: translateX(100%); }
}

@keyframes routeLoadingWave {
  to { height: 12px; opacity: 0.52; }
}

@keyframes routeLoadingGlow {
  0%, 100% { opacity: 0.62; transform: scale(0.94); }
  50% { opacity: 1; transform: scale(1.06); }
}

@media (max-width: 768px) {
  #app .route-ai-loading-card {
    padding: 17px 15px;
    border-radius: 20px;
  }

  .route-loading-header {
    grid-template-columns: 46px minmax(0, 1fr);
    gap: 11px;
  }

  .route-loading-visual {
    width: 44px;
    height: 44px;
  }

  .route-loading-orbit {
    inset: 1px;
  }

  .route-loading-orb {
    width: 32px;
    height: 32px;
    border-radius: 11px;
  }

  #app .route-loading-copy h3 {
    font-size: 16px;
  }

  .route-loading-copy p {
    font-size: 9.5px;
  }

  .route-loading-live {
    grid-column: 2;
    width: fit-content;
    margin-top: -4px;
    padding: 4px 8px;
    font-size: 8px;
  }

  .route-loading-progress-row {
    margin-top: 15px;
  }

  .route-loading-steps {
    gap: 4px;
    margin-top: 13px;
  }

  .route-loading-step {
    grid-template-columns: 24px minmax(0, 1fr) auto;
    gap: 8px;
    min-height: 39px;
    padding: 6px 8px;
  }

  .route-loading-step-icon {
    width: 24px;
    height: 24px;
    border-radius: 8px;
  }

  .route-loading-step-copy {
    align-items: flex-start;
    flex-direction: column;
    gap: 1px;
  }

  .route-loading-step-copy strong {
    font-size: 9.7px;
  }

  .route-loading-step-copy small {
    font-size: 8px;
  }

  .route-loading-foot {
    font-size: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .route-loading-orbit,
  .route-loading-orb,
  .route-loading-live i,
  .route-loading-track > span::after,
  .route-loading-wave i,
  .route-loading-glow {
    animation: none;
  }
}

/* Fixed route package */
.route-package {
  position: relative;
  margin-top: 20px;
  padding: 30px;
  overflow: hidden;
  border: 1px solid var(--apple-separator);
  border-radius: 28px;
  background:
    radial-gradient(circle at 96% 0%, rgba(239, 86, 84, 0.12), transparent 31%),
    var(--apple-surface);
  box-shadow: var(--apple-shadow);
}

.route-package-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 28px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--apple-separator);
}

.route-package-heading {
  min-width: 0;
}

.route-package-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 11px;
  color: var(--palette-burgundy);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  border: 1px solid rgba(129, 2, 31, 0.08);
  border-radius: 999px;
  background: rgba(239, 86, 84, 0.08);
}

#app .route-package-heading h2 {
  margin: 14px 0 9px;
  color: var(--apple-ink);
  font-size: clamp(28px, 3vw, 38px);
  letter-spacing: -0.04em;
}

.route-package-heading > p {
  max-width: 760px;
  color: var(--apple-secondary);
  font-size: 14px;
  line-height: 1.7;
}

.route-package-metrics {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.route-package-metrics span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 10px;
  color: var(--apple-secondary);
  font-size: 11px;
  font-weight: 650;
  white-space: nowrap;
  border: 1px solid rgba(129, 2, 31, 0.07);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.52);
}

.route-package-stops {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 8px;
  margin-top: 20px;
}

.route-package-stop {
  appearance: none;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 17px;
  width: 100%;
  padding: 18px;
  color: var(--apple-ink);
  text-align: left;
  border: 1px solid rgba(129, 2, 31, 0.075);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.55);
  cursor: pointer;
  transition:
    transform 0.22s ease,
    border-color 0.22s ease,
    background 0.22s ease;
}

.route-package-stop:hover {
  transform: translateX(3px);
  border-color: rgba(129, 2, 31, 0.17);
  background: rgba(255, 255, 255, 0.82);
}

.route-package-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  color: #fff;
  font-size: 16px;
  font-weight: 800;
  border-radius: 12px;
  background: linear-gradient(145deg, #ef5654, #81021f);
  box-shadow: 0 6px 14px rgba(129, 2, 31, 0.18);
}

.route-package-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.route-package-name-row {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.route-package-name-row strong {
  color: var(--apple-ink);
  font-size: 17px;
  line-height: 1.35;
}

.route-package-category {
  padding: 4px 7px;
  color: var(--apple-red-deep);
  font-size: 10px;
  font-weight: 700;
  border-radius: 5px;
  background: rgba(239, 86, 84, 0.09);
}

.route-package-place {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  color: var(--apple-secondary);
  font-size: 11px;
}

.route-package-rating {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 5px;
  color: #b17d00;
}

.route-package-desc {
  display: -webkit-box;
  margin-top: 8px;
  overflow: hidden;
  color: var(--apple-secondary);
  font-size: 12.5px;
  line-height: 1.65;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.route-package-tags {
  display: flex;
  gap: 5px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.route-package-tags > span {
  padding: 4px 7px;
  color: var(--apple-secondary);
  font-size: 9.5px;
  border: 1px solid rgba(129, 2, 31, 0.06);
  border-radius: 5px;
  background: rgba(129, 2, 31, 0.035);
}

.route-package-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--apple-red-deep);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.route-package-status .is-done {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #2e7d32;
}

.route-package-stop.is-checked {
  border-color: rgba(52, 199, 89, 0.18);
  background: rgba(52, 199, 89, 0.055);
}

@media (max-width: 768px) {
  .route-package {
    margin-top: 14px;
    padding: 17px;
    border-radius: 22px;
  }

  .route-package-head {
    gap: 14px;
    padding-bottom: 17px;
    flex-direction: column;
  }

  #app .route-package-heading h2 {
    margin-top: 11px;
    font-size: 24px;
  }

  .route-package-heading > p {
    font-size: 12.5px;
  }

  .route-package-metrics {
    justify-content: flex-start;
  }

  .route-package-metrics span {
    font-size: 10.5px;
  }

  .route-package-stops {
    margin-top: 14px;
  }

  .route-package-stop {
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 12px;
    padding: 15px 13px;
  }

  .route-package-index {
    width: 30px;
    height: 30px;
    font-size: 12px;
    border-radius: 9px;
  }

  .route-package-name-row strong {
    font-size: 15px;
  }

  .route-package-category {
    font-size: 9.5px;
  }

  .route-package-place {
    font-size: 10.5px;
  }

  .route-package-desc {
    margin-top: 7px;
    font-size: 12px;
    line-height: 1.65;
    -webkit-line-clamp: 3;
  }

  .route-package-tags > span {
    font-size: 9px;
  }

  .route-package-status {
    font-size: 10.5px;
  }

  .route-package-status {
    grid-column: 2;
    justify-self: start;
    margin-top: 3px;
  }
}

:root[data-theme="dark"] .route-package {
  border-color: rgba(255, 255, 255, 0.075);
  background:
    radial-gradient(circle at 96% 0%, rgba(239, 86, 84, 0.1), transparent 31%),
    var(--apple-surface);
}

:root[data-theme="dark"] .route-package-label,
:root[data-theme="dark"] .route-package-metrics span,
:root[data-theme="dark"] .route-package-stop {
  border-color: rgba(255, 255, 255, 0.075);
  background: rgba(255, 255, 255, 0.04);
}

:root[data-theme="dark"] .route-package-stop:hover {
  background: rgba(255, 255, 255, 0.065);
}
</style>
