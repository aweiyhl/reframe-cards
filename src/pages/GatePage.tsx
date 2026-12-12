import type { Capabilities } from '../storage'
import type { StoreStatus, StoreTier } from '../storage'
import { CrisisCard } from '../components/CrisisNotice'

type Props = {
  caps: Capabilities
  status: StoreStatus
  tier: StoreTier
  /** 存储已经就绪，这一屏只用于首次说明 */
  ready: boolean
  onActivate: () => Promise<void>
  onWelcome: () => void
}

function storageCopy(
  tier: StoreTier,
  isLocalFile: boolean,
): { title: string; body: string; action: string } {
  if (isLocalFile) {
    return {
      title: '你打开的是单文件版，记录存在这台电脑的浏览器里',
      body: '双击打开的单文件版受浏览器安全限制，不能直接往硬盘写文件，所以记录存在浏览器本地数据库里。它不会离开这台设备，也不会联网。随时可以在「数据」页把记录导出成 Markdown 或 JSON 取走。',
      action: '开始写第一张',
    }
  }
  switch (tier) {
    case 'fsa-dir':
      return {
        title: '选一个文件夹，记录会变成一个一个的 .md 文件',
        body: '每次练习写一个 Markdown 文件，放在你选的文件夹里。你可以用任何笔记软件打开它们，也可以随时拷走、备份、删掉。浏览器不会把它们发给任何人。',
        action: '选择一个文件夹',
      }
    case 'opfs':
      return {
        title: '这台浏览器会把记录存在本机私有目录',
        body: '你的浏览器不支持「选择文件夹」，所以记录会存在浏览器的本地私有目录里。文件不会离开这台设备，但你需要用「数据」页的导出把它们取出来。',
        action: '开始使用',
      }
    default:
      return {
        title: '这台浏览器只能存在本地数据库里',
        body: '记录会存在浏览器本地数据库。它不会离开这台设备，但清理浏览器数据会一起清掉，请定期用「数据」页导出备份。',
        action: '开始使用',
      }
  }
}

export function GatePage({ caps, status, tier, ready, onActivate, onWelcome }: Props) {
  const copy = storageCopy(tier, caps.isLocalFile)
  const needsGesture = status.state === 'needs-gesture'

  return (
    <div className="gate">
      <section className="gate-hero">
        <p className="eyebrow">把脑子里那团想法拆成五格，写下来，七天后再看</p>
        <h1>
          一次只做一件事：
          <br />
          写一张卡，七天后再看一遍
        </h1>
        <p className="gate-lead">
          不做量表，不打分，不下结论，不给你建议。你只是把当时想到的写下来，
          过一周再回来看。记录只存在你自己的设备上，没有账号，没有云端。
        </p>
      </section>

      <section className="gate-steps">
        <div className="step">
          <span className="step-num">01</span>
          <h3>按五格写</h3>
          <p>情境、自动想法、支持证据、反对证据、替代想法。顺序固定，不逼你一次填满。</p>
        </div>
        <div className="step">
          <span className="step-num">02</span>
          <h3>{caps.isLocalFile ? '存进清单' : '存成一个文件'}</h3>
          <p>
            {caps.isLocalFile
              ? '卡片保存在本机浏览器里，随时能在「数据」页导出成 Markdown 或 JSON。'
              : '一张卡就是一个 .md。你能用任何编辑器打开，也能随时拷走。'}
          </p>
        </div>
        <div className="step">
          <span className="step-num">03</span>
          <h3>七天后并排看</h3>
          <p>左边是当时写的，右边是今天的想法。两栏放在一起，你自己看差别。</p>
        </div>
      </section>

      <section className="gate-action">
        <p className="gate-storage-title">{copy.title}</p>
        <p className="gate-storage-body">{copy.body}</p>
        {status.state === 'error' && <p className="gate-error">{status.message}</p>}
        {needsGesture && status.reason && <p className="gate-hint">{status.reason}</p>}
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => (ready ? onWelcome() : void onActivate())}
        >
          {ready ? '明白，开始写第一张' : copy.action}
        </button>
        <p className="gate-note">
          {caps.isLocalFile
            ? '这个单文件不会联网。你可以随时用「数据」页把全部记录导出带走。'
            : caps.persistentHandle
              ? '桌面版 Chrome / Edge 会记住这个文件夹，下次打开不用再选。'
              : caps.fsaDir
                ? '手机上浏览器不会记住这个文件夹，每次需要重新授权一次。'
                : '你可以随时用「数据」页把全部记录导出成一个 JSON 文件。'}
        </p>
      </section>

      <CrisisCard />
    </div>
  )
}
