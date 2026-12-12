import { IconPhone } from './Icons'

/**
 * 专业求助入口。
 * CrisisBar 由页脚全局渲染，所有页面都会出现，页面内不要重复放。
 * CrisisCard 用于说明页与数据页，列出完整求助渠道。
 * 它不做危机评估，只做一件事：让需要帮助的人一次点击就能拨出去。
 */

export function CrisisBar() {
  return (
    <a className="crisis-bar" href="tel:12356" aria-label="拨打全国心理援助热线 12356">
      <IconPhone size={16} />
      <span>
        如果现在很难受，可以先放下这个工具，拨 <strong>12356</strong>
        （全国心理援助热线，24 小时）
      </span>
    </a>
  )
}

export function CrisisCard() {
  return (
    <section className="crisis-card" aria-label="专业求助入口">
      <h2>这个工具不能做的事</h2>
      <p>
        它不提供心理诊断，不提供评估或评分，不提供疗愈建议，也不做危机评估。
        它只帮你把想法写下来、过几天再看一遍。仅此而已。
      </p>
      <div className="crisis-lines">
        <p>
          <span>全国心理援助热线</span>
          <a href="tel:12356">12356</a>
        </p>
        <p>
          <span>北京心理危机研究与干预中心</span>
          <a href="tel:01082951332">010-82951332</a>
        </p>
        <p>
          <span>紧急情况</span>
          <a href="tel:120">120</a>
        </p>
      </div>
      <p className="crisis-foot">
        这些服务由专业机构提供。本工具与它们没有隶属关系，也无法替代它们。
      </p>
    </section>
  )
}
