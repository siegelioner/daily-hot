/*
 * 平台图标
 *
 * 优先加载 public/images/{value}.svg；图标文件缺失（当前 81 个推送里有 34 个没有
 * 对应 svg）或加载失败时，回退为「首字 + 渐变底色」的方块。
 *
 * 为什么不直接用 <img alt={label}>：图片 404 时浏览器会把 alt 文本塞进 24px 宽的
 * 盒子里，中文逐字换行成竖排，卡片头部布局被撑坏。所以这里 alt 置空，失败即换成
 * 可以撑住尺寸的占位块。
 */
'use client'

import { useState } from 'react'

interface PlatformIconProps {
  /** 平台标识，对应 public/images/{value}.svg */
  value: string
  /** 平台名称，取首字作为占位符 */
  label: string
  /** 尺寸（px），默认 24 */
  size?: number
}

/** 占位块配色，按平台标识哈希取一组，保证同一平台颜色稳定 */
const GRADIENTS = [
  ['#fb7185', '#e11d48'],
  ['#fbbf24', '#f97316'],
  ['#34d399', '#059669'],
  ['#60a5fa', '#2563eb'],
  ['#a78bfa', '#7c3aed'],
  ['#22d3ee', '#0891b2'],
  ['#f472b6', '#db2777'],
  ['#94a3b8', '#475569'],
]

function pickGradient(seed: string) {
  let hash = 0

  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000
  }

  return GRADIENTS[hash % GRADIENTS.length]
}

export default function PlatformIcon({ value, label, size = 24 }: PlatformIconProps) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    const [from, to] = pickGradient(value)

    return (
      <span
        aria-label={label}
        className="rounded-md shrink-0 flex items-center justify-center font-semibold text-white select-none"
        role="img"
        style={{
          width: size,
          height: size,
          fontSize: Math.round(size * 0.58),
          lineHeight: 1,
          backgroundImage: `linear-gradient(135deg, ${from}, ${to})`,
        }}
      >
        {label.trim().charAt(0)}
      </span>
    )
  }

  return (
    <img
      aria-hidden
      alt=""
      className="rounded-md shrink-0"
      height={size}
      src={`/images/${value}.svg`}
      width={size}
      onError={() => setFailed(true)}
    />
  )
}
