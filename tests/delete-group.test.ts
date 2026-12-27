import { describe, expect, it } from 'vitest'
import { deleteCategoryOverlay } from '../src/core/matcher.ts'
import { validateManualGroups } from '../src/host-manual.ts'
import type { GroupsConfig, ManualGroups } from '../src/core/types.ts'

const emptyConfig: GroupsConfig = { categories: [] }

function normalized(manual: ManualGroups): Required<ManualGroups> {
  return {
    categories: manual.categories,
    assignments: manual.assignments,
    categoryOrder: manual.categoryOrder ?? [],
    workspaceOrder: manual.workspaceOrder ?? {},
    renamed: manual.renamed ?? {},
    hidden: manual.hidden ?? [],
  }
}

describe('deleteCategoryOverlay', () => {
  it('cleans stale assignment entries pointing at a deleted manual group', () => {
    const manual = normalized({
      categories: ['个人', '工作'],
      assignments: { live: '个人', idle: '工作', stale1: '个人', stale2: '个人' },
      categoryOrder: ['个人', '工作'],
      workspaceOrder: { 个人: ['live', 'stale1'], 工作: ['idle'] },
    })
    const workspaces = [
      { workspaceId: 'live', path: '/live', title: 'Live' },
      { workspaceId: 'idle', path: '/idle', title: 'Idle' },
    ]

    const next = deleteCategoryOverlay(emptyConfig, manual, '个人', workspaces)

    // stale workspace ids are removed, live members forced to top-level (null)
    expect(next.assignments).toEqual({ live: null, idle: '工作' })
    expect(next.categories).toEqual(['工作'])
    expect(next.categoryOrder).toEqual(['工作'])
    expect(next.workspaceOrder).toEqual({ 工作: ['idle'] })
    // passes the host write-boundary validation (previously 400 on stale refs)
    expect(() => validateManualGroups(next, [])).not.toThrow()
  })

  it('hides a deleted rule category and drops stale references to its display name', () => {
    const config: GroupsConfig = {
      categories: [{ name: 'Rules', rules: [{ nameContains: 'x' }] }],
    }
    const manual = normalized({
      categories: [],
      assignments: { live: 'MyRules', stale: 'MyRules' },
      categoryOrder: ['MyRules'],
      workspaceOrder: { MyRules: ['live', 'stale'] },
      renamed: { Rules: 'MyRules' },
    })
    const workspaces = [{ workspaceId: 'live', path: '/live', title: 'x' }]

    const next = deleteCategoryOverlay(config, manual, 'MyRules', workspaces)

    expect(next.hidden).toEqual(['Rules'])
    expect(next.renamed).toEqual({})
    expect(next.assignments).toEqual({ live: null })
    expect(next.categoryOrder).toEqual([])
    expect(next.workspaceOrder).toEqual({})
    expect(() => validateManualGroups(next, ['Rules'])).not.toThrow()
  })
})
