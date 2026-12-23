import writeExcelFile from 'write-excel-file/browser'

// 所有表单字段按文本写入，保留电话前导零，避免将参与者输入解释为公式。
const columns = [
  ['序号', 10, (_, i) => i + 1],
  ['报名姓名', 18, row => row.fullName],
  ['手机号码', 20, row => row.phone],
  ['账号昵称', 22, row => row.nickname],
  ['紧急联系人', 22, row => row.emergencyContact],
  ['紧急联系电话', 23, row => row.emergencyPhone],
  ['参与备注', 44, row => row.notes],
  ['报名时间', 25, row => row.registeredAt],
  ['同意须知时间', 25, row => row.agreedAt]
]

export async function rosterWorkbook(activity, people, schedule) {
  const banner = (value, style) => [
    { type:String, value, columnSpan:columns.length, alignVertical:'center', ...style },
    ...Array(columns.length - 1).fill(null)
  ]
  const data = [
    banner(activity.title + '  ·  报名名单', {
      fontWeight:'bold', fontSize:15, height:32, backgroundColor:'#89352B', textColor:'#FFFFFF'
    }),
    banner(schedule + '    ' + activity.venue + '    共 ' + people.length + ' 条报名记录', {
      height:28, wrap:true, backgroundColor:'#F7EDE1', textColor:'#55372C'
    }),
    columns.map(([value]) => ({
      type:String, value, fontWeight:'bold', textColor:'#FFFFFF', backgroundColor:'#623F36',
      alignVertical:'center', height:24
    })),
    ...people.map((person, index) => columns.map(([, , get], col) => ({
      type:col === 0 ? Number : String, value:get(person, index) ?? '',
      backgroundColor:index % 2 ? '#FAF6F0' : '#FFFFFF', alignVertical:'center', wrap:true
    })))
  ]
  return writeExcelFile(data, {
    sheet:'报名名单', orientation:'landscape',
    columns:columns.map(([, width]) => ({ width })),
    stickyRowsCount:3, stickyColumnsCount:2,
    autoFilter:{ from:{ row:3, column:1 }, to:{ row:data.length, column:columns.length } }
  }, { worker:false }).toBlob()
}
