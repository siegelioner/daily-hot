/*
 * @Description: 顶部分类导航栏（Tab 模式）：点击切换当前分类，内容区只渲染该分类的卡片
 * 取代原「右侧锚点指示器 + 全分类纵向铺开」布局；接管 #cat-分类 的 hash 定位
 */
'use client'

import { StarFill } from '@gravity-ui/icons'
import { cn } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'

import { CATEGORY_GROUPS, FAVORITE_CATEGORY, HOT_CATEGORY_LIST } from '@/config/hot-list'
import { useHomeView } from '@/hooks/use-home-view'

interface TabItem {
  category: string
  count: number
}

/** SSR / 客户端首帧共用的静态导航：只从配置推导，规避 persist 状态 hydration 不匹配 */
const STATIC_TABS: TabItem[] = CATEGORY_GROUPS.map(({ category, values }) => ({ category, count: values.length }))

export default function CategoryNav() {
  const [mounted, setMounted] = useState(false)
  const { sections, activeCategory, setActiveCategory } = useHomeView()
  const listRef = useRef<HTMLDivElement>(null)
  const hashAppliedRef = useRef(false)

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0)

    return () => clearTimeout(timer)
  }, [])

  // 带 #cat-分类名 访问时定位到对应分类（中文分类名会被编码进 hash，需解码后匹配）。
  // 只处理一次：不写回 hash，保证每次打开默认落在第一个分类（与用户选择一致）；
  // 也避免分类列表后续变化（收藏/隐藏）时重复覆盖用户手动切换的分类
  useEffect(() => {
    if (!mounted || hashAppliedRef.current) return

    const hash = window.location.hash

    if (!hash.startsWith('#cat-')) {
      hashAppliedRef.current = true

      return
    }

    hashAppliedRef.current = true
    const target = decodeURIComponent(hash.slice('#cat-'.length))

    if (sections.some(({ category }) => category === target)) setActiveCategory(target)
  }, [mounted, sections, setActiveCategory])

  const tabs: TabItem[] = mounted
    ? sections.map(({ category, values }) => ({ category, count: values.length }))
    : STATIC_TABS
  const current = mounted ? activeCategory : HOT_CATEGORY_LIST[0]

  const select = (category: string) => {
    setActiveCategory(category)
    // 单分类内容比全量分节短，切回顶部避免停留在上一分类的深滚动位置
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return

    event.preventDefault()
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length

    select(tabs[next].category)
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <nav aria-label="分类导航" className="-mx-1 px-1">
      <div
        ref={listRef}
        className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
      >
        {tabs.map(({ category, count }, index) => {
          const isActive = category === current

          return (
            <button
              key={category}
              aria-selected={isActive}
              className={cn(
                'flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground font-bold'
                  : 'text-muted hover:bg-default hover:text-foreground',
              )}
              role="tab"
              tabIndex={isActive ? 0 : -1}
              type="button"
              onClick={() => select(category)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {category === FAVORITE_CATEGORY && <StarFill className="text-warning" width={14} />}
              {category}
              <span className={cn('text-xs', isActive ? 'opacity-80' : 'opacity-60')}>{count}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
