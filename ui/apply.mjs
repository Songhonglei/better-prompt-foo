import fs from 'node:fs';
import path from 'node:path';

// Apply only to the generated bilingual tree, never to the upstream checkout.
export function workspace(root, replace) {
  function range(file, start, end, content) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const a = source.indexOf(start);
    const b = source.indexOf(end, a + start.length);
    if (a < 0 || b < 0 || source.lastIndexOf(start) !== a) {
      throw Error('Review source range in ' + file + ' ' + start);
    }
    replace(file, source.slice(a, b), content);
  }
  for (const file of ['RunSummary.tsx', 'workspace.css']) {
    fs.copyFileSync('ui/' + file, path.join(root, file));
  }
  fs.copyFileSync('ui/Navigation.tsx', path.join(root, 'components/Navigation.tsx'));
  const html = '../index.html';
  fs.copyFileSync('.local/source/src/app/index.html', path.join(root, html));
  replace(
    html,
    '<meta charset="UTF-8" />',
    '<meta charset="UTF-8" />\n    <meta name="color-scheme" content="light dark" />',
  );
  replace('main.tsx', "import './index.css';", "import './index.css';\nimport './workspace.css';");
  replace('components/PageShell.tsx', '<main>', '<main id="bp-main" tabIndex={-1}>');
  replace('routes.tsx', "? '/launcher' : EVAL_ROUTES.ROOT", "? '/launcher' : EVAL_ROUTES.LIST");
  const table = 'components/data-table/data-table.tsx';
  replace(table, '<th\n      key={header.id}', '<th scope="col"\n      key={header.id}');
  replace(
    table,
    'ref={scrollContainerRef}',
    `ref={scrollContainerRef} role="region" tabIndex={0} aria-label={globalFilterLabel} data-bp-table=""`,
  );
  replace(
    table,
    '<td\n                key={cell.id}',
    `<td data-bp-col={cell.column.id} data-bp-label={typeof cell.column.columnDef.header==='string'?cell.column.columnDef.header:undefined}
                key={cell.id}`,
  );
  replace(
    table,
    'sm:group-hover:pointer-events-auto',
    'sm:group-hover:pointer-events-auto sm:group-focus-within:opacity-100 sm:group-focus-within:pointer-events-auto',
  );
  for (const [file, en, zh] of [
    ['datasets/Datasets', 'datasets', '搜索数据集'],
    ['prompts/Prompts', 'prompts', '搜索提示词'],
    ['evals/components/EvalsTable', 'evaluations', '搜索评估名称或 ID'],
    ['model-audit-history/ModelAuditHistory', 'scans', '搜索扫描记录'],
    ['eval/components/CustomMetricsDialog', 'custom metrics', '搜索自定义指标'],
    ['redteam/report/components/ReportsTable', 'reports', '搜索报告'],
  ]) {
    replace(
      'pages/' + file + '.tsx',
      `globalFilterLabel="Search ${en}"`,
      `globalFilterLabel={labZh?'${zh}':'Search ${en}'}`,
    );
  }
  for (const file of ['datasets/Datasets', 'prompts/Prompts', 'history/History']) {
    const src = 'pages/' + file + '.tsx';
    replace(src, '<PageContainer className="fixed', '<PageContainer className="bp-catalog fixed');
    replace(
      src,
      'bg-white dark:bg-zinc-900 p-4 flex-1 min-h-0 flex flex-col',
      'bp-flat flex-1 min-h-0 flex flex-col',
    );
  }
  const page = 'pages/evals/page.tsx';
  range(
    page,
    '<PageContainer className=',
    '<EvalsTable',
    `<PageContainer className="bp-home">
     <PageHeader className="bp-title">
       <h1>{labZh?'评估工作台':'Evaluation workspace'}</h1>
       <Button asChild><Link to={ROUTES.SETUP}><Plus size={17} aria-hidden="true"/>{labZh?'新建评估':'New evaluation'}</Link></Button>
     </PageHeader>
     <div className="bp-hub"><div className="bp-runs">
      `,
  );
  const runs = 'pages/evals/components/EvalsTable.tsx';
  replace(
    runs,
    'import { DataTable }',
    `import {RunRate,RunSummary,group,type Scope} from '@app/RunSummary';
import { DataTable }`,
  );
  replace(
    runs,
    'const location = useLocation();',
    `const location = useLocation();
 const [scope,setScope]=useState<Scope>('all');
 const [revision,reload]=useState(0);`,
  );
  replace(
    runs,
    '[location.pathname, location.search, fetchEvals]',
    '[location.pathname, location.search, fetchEvals,revision]',
  );
  replace(
    runs,
    'let rows_ = evals;',
    `let rows_ = scope==='all'?evals:evals.filter(run=>group(run)===scope);`,
  );
  replace(
    runs,
    '[evals, filterByDatasetId, focusedEvalId]',
    '[evals, filterByDatasetId, focusedEvalId, scope]',
  );
  replace(runs, 'size: 280,', 'size: 300,');
  replace(
    runs,
    'className="line-clamp-2 text-sm font-medium text-foreground hover:text-primary hover:underline"',
    'className="bp-run-link"',
  );
  replace(
    runs,
    '{text || (labZh ? "未命名评估" : \'Untitled evaluation\')}',
    `<span>{text || (labZh?'未命名评估':'Untitled evaluation')}</span>
              {deletionEnabled && <small>{row.original.evalId}</small>}`,
  );
  range(
    runs,
    'cell: ({ getValue }) => {\n          const rate =',
    'meta: { align:',
    `cell: ({row})=><RunRate run={row.original}/>,
        size: 168,
        `,
  );
  replace(runs, 'size: 112,', 'size: 132,');
  replace(
    runs,
    '<DataTable\n        columns=',
    `{deletionEnabled&&<RunSummary runs={evals} scope={scope} loading={isLoading} error={error}
       onScope={value=>{setScope(value);setRowSelection({})}} onRefresh={()=>{setRowSelection({});reload(x=>x+1)}}/>}
      <DataTable
        columns=`,
  );
  replace(
    runs,
    'emptyMessage={(labZh ?',
    `emptyMessage={scope!=='all'?(labZh?'该分组暂无评估，可切换到“全部”。':'No runs in this group. Select All.'):(labZh ?`,
  );
  const view = 'pages/eval/components/ResultsView.tsx';
  replace(
    view,
    'const [resultsTableZoom,',
    `const [focusId,setFocusId]=React.useState<string|null>(null);
  const focusOutput=Boolean(currentEvalId && currentEvalId===focusId && visiblePromptCount && head.vars.length);
  const viewColumns=React.useMemo(()=>focusOutput
    ? Object.fromEntries(Object.entries(currentColumnState.columnVisibility).map(([key,visible])=>[key,key.startsWith('Variable ')?false:visible]))
    : currentColumnState.columnVisibility,[currentColumnState.columnVisibility,focusOutput]);
  const [resultsTableZoom,`,
  );
  replace(
    view,
    'columnVisibility={currentColumnState.columnVisibility}',
    'columnVisibility={viewColumns}',
  );
  replace(
    view,
    '<FiltersForm />',
    `<FiltersForm />
                    {head.vars.length>0 && visiblePromptCount>0 && <Button size="sm" variant="outline" aria-pressed={focusOutput}
                      onClick={()=>setFocusId(focusOutput?null:currentEvalId??null)}>
                       {focusOutput?(labZh?'恢复变量':'Restore variables'):(labZh?'聚焦输出':'Focus outputs')}
                    </Button>}`,
  );
  replace(
    view,
    '<SearchInput\n                      value={searchInputValue}',
    '<SearchInput aria-label={labZh?"搜索评估结果":"Search results"}\n                      value={searchInputValue}',
  );
  replace(
    view,
    'className="flex flex-col gap-3 mt-4 pt-4 border-t border-border/50"',
    'className="bp-results-tools"',
  );
  replace(
    view,
    'className="flex flex-col bg-background text-foreground print:bg-white"',
    'className="bp-detail flex flex-col bg-background text-foreground print:bg-white"',
  );
  replace(
    view,
    'className="px-4 flex flex-1 min-h-0 flex-col"',
    'className="bp-matrix px-4 flex flex-1 min-h-0 flex-col"',
  );
  replace(
    view,
    '} {filterMode}\n',
    `} {labZh?({all:'全部',passes:'通过',failures:'失败',errors:'错误',different:'差异',highlights:'高亮','user-rated':'人工评分'})[filterMode]:filterMode}\n`,
  );
  const matrix = 'pages/eval/components/ResultsTable.tsx';
  replace(matrix, 'PROMPT_COLUMN_SIZE_PX = 480', 'PROMPT_COLUMN_SIZE_PX = 335');
  replace(matrix, 'METADATA_COLUMN_MIN_SIZE_PX = 160', 'METADATA_COLUMN_MIN_SIZE_PX = 88');
  replace(matrix, 'METADATA_COLUMN_MAX_SIZE_PX = 360', 'METADATA_COLUMN_MAX_SIZE_PX = 208');
  replace(
    matrix,
    'id="results-table-container"',
    `id="results-table-container" tabIndex={0} role="region" aria-label={labZh?'用例与输出':'Cases and outputs'}`,
  );
  replace(
    matrix,
    '<th\n                      key={header.id}',
    `<th scope={isFinalRow?'col':'colgroup'}\n                      key={header.id}`,
  );
  replace(matrix, 'flex w-screen shrink-0', 'flex shrink-0');
  replace(matrix, '<div className="h-4" />\n      <ResultsTableHeader', '<ResultsTableHeader');
  const audit = 'pages/model-audit-setup/ModelAuditSetupPage.tsx';
  replace(audit, 'className="min-h-screen bg-zinc-50 dark:bg-zinc-950"', 'className="bp-audit"');
  const guide = 'pages/model-audit/components/InstallationGuide.tsx';
  replace(
    guide,
    'className="border-amber-400/50 bg-amber-50/50 dark:bg-amber-950/20"',
    'className="bp-install"',
  );
  replace(
    guide,
    '<h4 className="text-sm font-medium text-muted-foreground mb-3">',
    '<details><summary>',
  );
  replace(guide, '</h4>', '</summary>');
  replace(guide, '</CardContent>', '</details></CardContent>');
  replace(guide, '<h3 className="text-lg font-semibold mb-4">', '<h3 className="sr-only">');

  replace(
    guide,
    '{copied ? (\n',
    `<span>{copied?(labZh?'已复制':'Copied'):(labZh?'复制命令':'Copy')}</span>{copied ? (\n`,
  );
  const creator = 'pages/eval-creator/components/EvaluateTestSuiteCreator.tsx';
  replace(creator, '<PageContainer>', '<PageContainer className="bp-create">');
  range(
    creator,
    '<Card className="mb-4 shadow-sm lg:mb-6">',
    '{/* Step 1: Providers */}',
    `<div className="bp-wizard">
       <Card className="bp-steps"><CardContent>
         <div className="bp-progress">
           <h2>{labZh?'配置进度':'Setup progress'}</h2>
           <span>{completedRequiredStepCount} / {requiredSteps.length}</span>
         </div>
         <progress max={requiredSteps.length} value={completedRequiredStepCount} aria-label={labZh?'已完成的必填步骤':'Completed required steps'}/>
         <nav aria-label={labZh?'设置步骤':'Setup steps'}>
         {setupSteps.map(step=><button key={step.id} type="button" aria-current={step.id===activeStep?'step':undefined}
             className={cn(step.isComplete&&'bp-complete')} onClick={()=>setActiveStep(step.id)}>
            <span>{step.isComplete?<Check size={16} aria-label={labZh?'已配置':'Configured'}/>:step.id}</span>
            <strong>{step.label}</strong>
            <small>{step.required ? step.count || (labZh?'必填':'Required') : (labZh?'可选':'Optional')}</small>
         </button>)}
         </nav>
       </CardContent></Card>
       <div className="bp-stage">
               `,
  );
  replace(
    creator,
    '</StepSection>\n                )}\n              </div>\n            </div>\n          </div>\n        </TabsContent>',
    `</StepSection>
                )}
                {shouldShowSummaryAction && <div className="bp-next"><Button type="button" variant={isReadyToRun?'default':'outline'} onClick={()=>setActiveStep(nextRecommendedStep.id)}>
                {isReadyToRun?(labZh?'检查运行选项':'Review run options'):(labZh?'继续配置':'Continue to ')+nextRecommendedStep.label}</Button></div>}
              </div>
            </div>
          </div>
        </TabsContent>`,
  );

  const paths = 'pages/model-audit/components/PathSelector.tsx';
  replace(paths, '<Alert variant="info">', '<Alert variant="info" className="bp-path-note">');
  replace(
    paths,
    'border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer',
    'bp-drop border border-dashed rounded-xl text-center transition-colors',
  );
  replace(
    paths,
    '<div className="flex flex-wrap gap-2 justify-center">',
    `<details><summary>{labZh?'支持的模型格式':'Supported model formats'}</summary>
    <div className="mt-3 flex flex-wrap gap-2 justify-center">`,
  );
  replace(
    paths,
    '</div>\n            </div>\n          </div>\n\n          {/* Manual Input */}',
    '</div></details>\n            </div>\n          </div>\n\n          {/* Manual Input */}',
  );
  replace(
    matrix,
    "pageCount <= 1 && 'opacity-50 pointer-events-none'",
    "pageCount <= 1 && 'hidden'",
  );
  replace(
    matrix,
    'key={cell.id}\n      style={{\n        width: cell.column.getSize(),',
    `key={cell.id}
      data-field={columnId}
      data-label={columnId === 'description' ? (labZh?'说明':'Description') :
        columnId.startsWith('Variable ') ? headVars[Number(columnId.slice(9))-1] :
        columnId.startsWith('TransformVar_') ? columnId.slice(13).replace(/^__/,'') :
        (cell.column.columnDef.meta as {displayLabel?:string}|undefined)?.displayLabel ?? columnId}
      style={{
        width: cell.column.getSize(),`,
  );
  replace(
    matrix,
    'size: PROMPT_COLUMN_SIZE_PX,',
    `size: PROMPT_COLUMN_SIZE_PX,
            meta: {displayLabel:[(labZh?'输出 ':'Output ')+(idx+1),prompt.provider?formatProviderString(prompt):''].filter(Boolean).join(' · ')} as object,`,
  );
  replace(matrix, 'scope={isFinalRow?', 'data-field={header.column.id} scope={isFinalRow?');
  replace(
    matrix,
    '<tbody>\n            {reactTable.getRowModel()',
    `<thead className="sr-only"><tr>{reactTable.getVisibleLeafColumns().map(column=>
            <th key={column.id} scope="col">{column.id==='description'?(labZh?'说明':'Description'):
              column.id.startsWith('Variable ')?head.vars[Number(column.id.slice(9))-1]:
              (column.columnDef.meta as {displayLabel?:string}|undefined)?.displayLabel??column.id}</th>)}</tr></thead>
          <tbody>
            {reactTable.getRowModel()`,
  );
  replace(
    view,
    'table.body?.some((row) => row.description)',
    'table.body?.some((row) => row.test?.description || row.description)',
  );
  replace(
    view,
    '<ColumnSelector\n                      columnData={columnData}\n                      selectedColumns={currentColumnState.selectedColumns}\n                      onChange={handleChange}',
    `<ColumnSelector
                      columnData={columnData}
                      selectedColumns={currentColumnState.selectedColumns}
                      onChange={(columns)=>{setFocusId(null);handleChange(columns)}}`,
  );
  const history = 'pages/history/History.tsx';
  replace(
    history,
    'className="block truncate font-mono text-sm text-primary hover:underline"',
    'className="bp-history-id font-mono text-xs text-primary hover:underline"',
  );
  replace(
    history,
    'size: 120,\n      },\n      ...(showDatasetColumn',
    'size: 150,\n      },\n      ...(showDatasetColumn',
  );
  replace(history, 'size: 300,', 'size: 228,');
  replace(
    history,
    "size: 120,\n      },\n      {\n        id: 'prompt'",
    "size: 156,\n      },\n      {\n        id: 'prompt'",
  );
  replace(
    history,
    '<DataTable\n',
    `<DataTable globalFilterLabel={labZh?'搜索评估、提供方或提示词':'Search runs, providers or prompts'}\n`,
  );
}
