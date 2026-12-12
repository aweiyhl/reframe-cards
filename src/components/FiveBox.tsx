import { BOXES, type BoxContent, type BoxKey } from '../model/card'

type Props = {
  value: BoxContent
  onChange?: (key: BoxKey, next: string) => void
  readOnly?: boolean
  /** 只读时用于右侧对照：显示为纯文本块 */
  variant?: 'edit' | 'read'
}

/**
 * 五格。顺序、编号、标签都是固定的，不做排序、不做拖拽、不做自定义。
 * V0 只有这一种结构，这是产品唯一的形态主张。
 */
export function FiveBox({ value, onChange, readOnly = false, variant = 'edit' }: Props) {
  return (
    <div className={variant === 'read' ? 'five-box five-box--read' : 'five-box'}>
      {BOXES.map((box) => {
        const id = `box-${box.key}`
        const text = value[box.key]
        return (
          <div className="box" key={box.key}>
            <label className="box-head" htmlFor={id}>
              <span className="box-index">{box.index}</span>
              <span className="box-label">{box.label}</span>
            </label>
            {readOnly ? (
              <div className="box-static" id={id}>
                {text.trim().length > 0 ? text : <span className="box-empty">（未填写）</span>}
              </div>
            ) : (
              <textarea
                id={id}
                className="box-input"
                value={text}
                placeholder={box.placeholder}
                rows={box.key === 'autoThought' || box.key === 'alternative' ? 3 : 2}
                onChange={(e) => onChange?.(box.key, e.target.value)}
                spellCheck={false}
              />
            )}
            {!readOnly && <p className="box-hint">{box.hint}</p>}
          </div>
        )
      })}
    </div>
  )
}
