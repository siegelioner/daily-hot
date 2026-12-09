/*
 * @Description: 首页视图状态（导航模式）
 * 顶部 Tab 与内容区共用同一份分类派生结果，避免隐藏 / 收藏 / 排序后两处不一致
 */
'use client'

import type { HotValue } from '@/config/hot-list'

import { useMemo } from 'react'

import {
  FAVORITE_CATEGORY,
  getCategoryValues,
  getOrderedCategories,
  HOT_CATEGORY_LIST,
  HOT_ITEMS,
} from '@/config/hot-list'
import { useAppStore } from '@/store/useAppStore'

export interface HomeSection {
  /** 分类名（含「常看」虚拟分类） */
  category: string
  /** 该分类下实际渲染的平台值 */
  values: HotValue[]
}

/**
 * 派生出「可见分节 + 当前分节」。
 * 与原分节布局完全同源：常看置顶、分类/平台用户排序、隐藏平台剔除、收藏项移入常看。
 */
export function useHomeView() {
  const hiddenItems = useAppStore((state) => state.hiddenItems)
  const sortItems = useAppStore((state) => state.sortItems)
  const categoryOrder = useAppStore((state) => state.categoryOrder)
  const favoriteItems = useAppStore((state) => state.favoriteItems)
  const activeCategory = useAppStore((state) => state.activeCategory)
  const setActiveCategory = useAppStore((state) => state.setActiveCategory)

  const sections = useMemo<HomeSection[]>(() => {
    const hiddenSet = new Set(hiddenItems ?? [])
    const favSet = new Set(favoriteItems)
    const favorites = favoriteItems.filter((value) => !hiddenSet.has(value) && HOT_ITEMS.raw(value))
    const categorySections = getOrderedCategories(categoryOrder)
      .map((category) => ({
        category,
        values: getCategoryValues(sortItems, category).filter(
          (value) => !hiddenSet.has(value) && !favSet.has(value) && HOT_ITEMS.raw(value),
        ),
      }))
      .filter(({ values }) => values.length > 0)

    return favorites.length
      ? [{ category: FAVORITE_CATEGORY, values: favorites }, ...categorySections]
      : categorySections
  }, [categoryOrder, sortItems, hiddenItems, favoriteItems])

  // 无显式选择时固定落在「资讯综合」（而非有收藏时的「常看」）；
  // 当前分类失效（被隐藏 / 配置下线）时回退到第一个可见分类，不留空白页
  const FALLBACK_CATEGORY: string = HOT_CATEGORY_LIST[0]
  const resolvedCategory = sections.some(({ category }) => category === activeCategory)
    ? activeCategory
    : sections.some(({ category }) => category === FALLBACK_CATEGORY)
      ? FALLBACK_CATEGORY
      : (sections[0]?.category ?? '')

  const activeSection = sections.find(({ category }) => category === resolvedCategory)

  /** 反查某平台当前实际渲染在哪个分节（收藏项会移入「常看」），供搜索跳转切换分类 */
  const categoryOfValue = (value: HotValue): string | undefined =>
    sections.find(({ values }) => values.includes(value))?.category

  return { sections, activeCategory: resolvedCategory, activeSection, setActiveCategory, categoryOfValue }
}
