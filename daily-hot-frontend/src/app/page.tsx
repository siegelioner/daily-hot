/*
 * @Author: 白雾茫茫丶<baiwumm.com>
 * @Date: 2025-11-19 15:55:09
 * @LastEditTime: 2026-11-25 13:20:00
 * @Description: 首页（导航模式：顶部 Tab 切换分类，内容区只渲染当前分类的卡片）
 */
'use client'

import { Card, Description, Separator, Skeleton } from '@heroui/react'
import { StarFill } from '@gravity-ui/icons'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import BlurFade from '@/components/BlurFade'
import HotCard from '@/components/HotCard'
import SkeletonCard from '@/components/SkeletonCard'
import { CATEGORY_GROUPS, FAVORITE_CATEGORY, HOT_ITEMS } from '@/config/hot-list'
import { useHomeView } from '@/hooks/use-home-view'

const gridClassName = 'grid gap-4 grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]'

// 挂载前的骨架：按默认分类的卡片数渲染单组网格，与真实布局同构，挂载切换时不跳动。
// 只从配置推导（SSR 与客户端首帧完全一致），不读 store 持久化状态，规避 hydration 不匹配
function SkeletonGrid() {
  const count = CATEGORY_GROUPS[0]?.values.length ?? 8

  return (
    <div className={gridClassName}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonHotCard key={index} />
      ))}
    </div>
  )
}

function SkeletonHotCard() {
  return (
    <Card className="p-0 gap-0">
      <Card.Header className="flex justify-between items-center flex-row p-3">
        <div className="flex items-center gap-2">
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="h-4 w-16 rounded-md" />
        </div>
        <Skeleton className="h-5 w-14 rounded-full" />
      </Card.Header>
      <Separator />
      <Card.Content className="relative py-0 h-81.75 overflow-hidden">
        <SkeletonCard />
      </Card.Content>
      <Separator />
      <Card.Footer className="p-3">
        <Skeleton className="h-4 w-32 rounded-md" />
      </Card.Footer>
    </Card>
  )
}

export default function Home() {
  const [mounted, setMounted] = useState(false)
  const { activeCategory, activeSection } = useHomeView()

  useEffect(() => {
    const timer = setTimeout(setMounted, 0, true)

    return () => clearTimeout(timer)
  }, [])

  // 挂载前渲染与真实布局同构的骨架，避免 SSR 空白 + 全屏 loading 的闪烁
  if (!mounted) {
    return <SkeletonGrid />
  }

  // 所有平台都被隐藏 / 配置下线时的空状态
  if (!activeSection) {
    return (
      <Description className="flex min-h-60 items-center justify-center text-center">
        暂无可显示的热榜，可在右上角「设置」中开启平台或分类。
      </Description>
    )
  }

  return (
    // key 随分类变化：切换到新分类时整组卡片重新淡入，与「切换」语义一致
    <BlurFade key={activeCategory} className="flex flex-col gap-3" transition={{ duration: 0.3, ease: 'easeOut' }}>
      <h2 className="flex items-center gap-1.5 text-lg font-black">
        {activeCategory === FAVORITE_CATEGORY && <StarFill className="text-warning" width={18} />}
        {activeCategory}
        <span className="text-sm font-normal text-muted">· {activeSection.values.length} 个平台</span>
      </h2>
      <div className={gridClassName}>
        {activeSection.values.map((value, index) => {
          const raw = HOT_ITEMS.raw(value)

          if (!raw) return null

          return (
            // layout="position"：设置里平台排序/显隐后，卡片 FLIP 滑动到新位置（只动画位置，避免 scale 拉伸卡内内容）
            <motion.div
              key={value}
              layout="position"
              transition={{ layout: { type: 'spring', stiffness: 350, damping: 35 } }}
            >
              {/* 每张卡独立 BlurFade（自身 useInView once 触发淡入，与兄弟状态解耦） */}
              <BlurFade className="h-full" delay={Math.min(index * 0.04, 0.24)}>
                <HotCard {...raw} />
              </BlurFade>
            </motion.div>
          )
        })}
      </div>
    </BlurFade>
  )
}
