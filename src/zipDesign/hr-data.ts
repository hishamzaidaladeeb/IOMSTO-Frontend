export const groups = [
  { title:'نظرة عامة', items:[['dashboard','لوحة التحكم','grid']] },
  { title:'إدارة القوى العاملة', items:[['employees','الموظفون','users'],['organization','الهيكل التنظيمي','tree'],['leave','الإجازات','calendar'],['attendance','الحضور والانصراف','clock'],['documents','مستندات الموظفين','file']] },
  { title:'التوظيف والاستقطاب', items:[['needs','الاحتياج الوظيفي','clipboard'],['jobs','الشواغر والمرشحون','briefcase'],['interviews','المقابلات والتقييم','message'],['offers','العروض والتعيين','award']] },
  { title:'تجربة الموظف', items:[['performance','إدارة الأداء','trend'],['training','التدريب والتطوير','award'],['benefits','المزايا والتأمينات','shield'],['payroll','الرواتب والتعويضات','file'],['offboarding','إنهاء الخدمة','inbox']] },
  { title:'التحليلات', items:[['reports','التقارير والإحصائيات','chart']] },
] as const

export const roles = ['مدير الموارد البشرية','موظف الموارد البشرية','رئيس القسم','الموظف'] as const
export type Role = typeof roles[number]
export type Entry = { id:string; name:string; person:string; dept:string; date:string; status:string; detail?:string; history?:{ title:string; date:string; note?:string }[]; versions?:File[]; values?:Record<string,string>; link?:string; day?:string }
export type Employee = { id:string; backendId?:number; name:string; job:string; dept:string; email:string; phone:string; date:string; status:string; balance:number; history?:Entry['history'] }
export const departments = ['التقنية','المنتج والتصميم','الموارد البشرية','العمليات','المالية','تجربة العملاء']
export const shortDate = (date = new Date()) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{ day:'numeric', month:'long', numberingSystem:'latn' }).format(date)
export const dateAt = (offset=0) => { const d=new Date(); d.setDate(d.getDate()+offset); return shortDate(d) }
export const isoDay = (offset=0) => { const d=new Date(); d.setDate(d.getDate()+offset); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
export const names = ['أحمد المطيري','سارة العتيبي','محمد القحطاني','نورة الدوسري','خالد الشمري','ريم الحربي','عبدالله الغامدي','ليان السبيعي','عمر الزهراني','هند المالكي','فيصل العنزي','مها اليامي']
const jobs = ['مهندس برمجيات','مصممة تجربة مستخدم','مدير الموارد البشرية','منسقة عمليات','محلل مالي','أخصائية تجربة العملاء','مهندس بنية تحتية','مديرة منتج','أخصائي استقطاب','مديرة عمليات','محاسب','أخصائية دعم']
const firstNames = ['يوسف','علي','عائشة','عبدالعزيز','فاطمة','مشاعل','سلمان','دانا','ماجد','بدر','جود','العنود','هيا','تركي','سلطان','أمل','روان']
const families = ['السالم','الفهد','الناصر','الموسى','العلي','المنصور','العمر','الحميد','السليم','الراشد','العبدالله','الزيد','الخالد','الراجحي']
export const initialEmployees:Employee[] = Array.from({length:248},(_,i)=> ({
  id:`EMP-${1001+i}`,name:names[i]??`${firstNames[(i-12)%17]} ${families[Math.floor((i-12)/17)]}`, job:jobs[i%12], dept:departments[i%6],
  email:`employee${1001+i}@iomsto.sa`,phone:`+966 55 000 ${1001+i}`,date:i>239?dateAt(-i%15):'12 يناير 2024',status:i>=236&&i<240?'غير نشط':'نشط',balance:12+i%12,
}))

const make = (prefix:string, rows:string[][]):Entry[] => rows.map(([name,person,dept,status,detail],i)=>({id:`${prefix}-${101+i}`,name,person,dept,date:dateAt(-i),day:isoDay(-i),status,detail}))

export const initialRecords:Record<string,Entry[]> = {
  leave:make('LV',[
    ['إجازة سنوية',names[0],'التقنية','قيد المراجعة','3 أيام'],['إجازة اضطرارية',names[1],'المنتج والتصميم','قيد المراجعة','يوم واحد'],
    ['إجازة مرضية',names[3],'العمليات','معتمد','يومان'],['إجازة سنوية',names[4],'المالية','معتمد','5 أيام'],['إجازة سنوية',names[5],'تجربة العملاء','معتمد','4 أيام'],['إجازة سنوية',names[6],'التقنية','معتمد','3 أيام'],['إجازة اعتيادية',names[7],'المنتج والتصميم','معتمد','يوم واحد'],['إجازة سنوية',names[8],'الموارد البشرية','معتمد','5 أيام'],
    ...initialEmployees.slice(12,24).map(e=>['إجازة سنوية',e.name,e.dept,'معتمد','3 أيام']),
  ]),
  needs:make('REQ',[
    ['مهندس برمجيات أول',names[0],'التقنية','بانتظار الموافقة','توسعة فريق تطوير المنصة'],['أخصائي استقطاب',names[2],'الموارد البشرية','قيد المراجعة','تعزيز فريق التوظيف'],['مصمم منتجات',names[1],'المنتج والتصميم','معتمد','دعم تطوير المنتجات'],['محلل أعمال',names[3],'العمليات','بانتظار الموافقة','دعم التخطيط التشغيلي'],['مهندس بيانات',names[6],'التقنية','قيد المراجعة','تطوير منصة البيانات'],['محاسب تكاليف',names[4],'المالية','بانتظار الموافقة','توسيع نطاق التقارير'],['أخصائي دعم فني',names[5],'تجربة العملاء','قيد المراجعة','تحسين أوقات الاستجابة'],['مهندس جودة',names[0],'التقنية','قيد المراجعة','توسعة فريق الاختبار'],['منسق مشاريع',names[3],'العمليات','بانتظار الموافقة','دعم فرق المشاريع'],['باحث تجربة مستخدم',names[1],'المنتج والتصميم','قيد المراجعة','دعم أبحاث المنتجات'],
  ]),
  jobs:make('JOB',jobs.map((job,i)=>[job,i%3===0?'لم يُحدد مرشح':names[(i+4)%12],departments[i%6],'مفتوح',i%3===0?'استقبال الطلبات':'فرز المرشحين'])),
  candidates:make('CAN',[
    ['مهندس برمجيات','بدر الرشيد','التقنية','قيد المراجعة','طلب ترشيح داخلي'],['مصممة تجربة مستخدم','أمل المبارك','المنتج والتصميم','مرشح للمقابلة','اجتاز الفرز الأولي'],['محلل مالي','راشد المانع','المالية','مرفوض','عدم تطابق الخبرة مع المتطلبات'],
  ]).map((e,i)=>({...e,link:`JOB-${[101,102,105][i]}`,values:{email:['badr.alrasheed','amal.almubarak','rashid.almanea'][i]+'@example.com',experience:['5','4','6'][i]}})),
  interviews:make('INT',[
    ['مقابلة تقنية','بدر الرشيد','التقنية','مجدول','10:30 صباحًا'],['مقابلة التصميم','أمل المبارك','المنتج والتصميم','مكتمل','التقييم: 4 من 5'],['مقابلة سلوكية','راشد المانع','المالية','مجدول','02:00 مساءً'],
  ]).map((e,i)=>({...e,link:`CAN-${101+i}`,values:{schedule:`${isoDay(i===1?-1:i+1)}T${i===2?'14:00':'10:30'}`,panel:'فريق استقطاب المواهب',...(i===1?{score:'4',feedback:'قدمت حلولًا جيدة وشرحت قراراتها بوضوح.'}:{})}})),
  offers:make('OFF',[
    ['عرض مهندس برمجيات','بدر الرشيد','التقنية','بانتظار الرد','عقد بدوام كامل'],['عرض مصممة تجربة مستخدم','أمل المبارك','المنتج والتصميم','مقبول','استكمال بيانات التعيين'],
  ]).map((e,i)=>({...e,link:`CAN-${101+i}`,values:{salary:i?'12000':'14500',start:isoDay(14),expiry:isoDay(7),contract:'دوام كامل'}})),
  attendance:[...initialEmployees.filter(e=>e.status==='نشط').map((e,i)=>({id:`AT-${101+i}`,name:'سجل اليوم',person:e.name,dept:e.dept,date:dateAt(),day:isoDay(),status:i===0?'بانتظار الانصراف':i<230?'حاضر':i<238?'متأخر':'غائب',detail:i===0?'08:00 — بانتظار الانصراف':i<230?'08:00 — 17:00':i<238?'08:27 — 17:00':'لا يوجد تسجيل',values:{in:i<230?'08:00':i<238?'08:27':'',out:i>0&&i<238?'17:00':''}})),...initialEmployees.slice(0,12).map((e,i)=>({id:`AT-PREV-${i}`,name:'سجل الدوام السابق',person:e.name,dept:e.dept,date:dateAt(-1),day:isoDay(-1),status:'حاضر',detail:'08:05 — 17:05',values:{in:'08:05',out:'17:05'}}))],
  documents:make('DOC',[
    ['عقد العمل',names[0],'التقنية','ساري','الإصدار 1'],['الهوية الوطنية',names[1],'المنتج والتصميم','ساري','الإصدار 1'],['شهادة المؤهل',names[2],'الموارد البشرية','ساري','الإصدار 1'],
  ]),
  orgUnits:make('ORG',departments.flatMap((d,i)=>[[d,names[i],d,'نشط','إدارة'],[`قسم ${['هندسة البرمجيات','تصميم المنتجات','استقطاب المواهب','خدمات الأعمال','المحاسبة','دعم العملاء'][i]}`,names[i],d,'نشط','قسم'],[jobs[i],names[i],d,'نشط','مسمى وظيفي']])),
  performance:make('PER', [['تقييم الأداء ربع السنوي',names[0],'التقنية','قيد التقييم','مراجعة أهداف الفريق'],['خطة تحسين الأداء',names[1],'المنتج والتصميم','مسودة','تحسين توثيق مخرجات التصميم']]),
  training:make('TRN', [['أساسيات إدارة المشاريع',names[0],'التقنية','مسجل','تطوير مهارات التخطيط'],['إدارة مقابلات التوظيف',names[8],'الموارد البشرية','مكتمل','تدريب داخلي']]),
  payroll:make('PAY', [['مسير رواتب الشهر',names[0],'التقنية','مسودة','مراجعة البدلات قبل الاعتماد'],['تعويض ساعات إضافية',names[4],'المالية','معتمد','ساعات العمل الإضافي'],['مسير الشهر السابق',names[0],'التقنية','مصروف','مسير شخصي معتمد']]).map((e,i)=>({...e,values:{base:i===1?'8400':'12500',allowance:i===1?'900':'1800',overtime:i===1?'450':'600',deduction:i===1?'200':'750',month:(i===2?isoDay(-31):isoDay()).slice(0,7)}})),
  benefits:make('BEN', [['التأمين الطبي',names[0],'التقنية','ساري','تغطية الموظف والعائلة'],['بدل الإنترنت',names[1],'المنتج والتصميم','قيد المراجعة','دعم العمل عن بعد']]),
  offboarding:make('END', [['استقالة طوعية',names[11],'تجربة العملاء','قيد المخالصة','تسليم العهد ومراجعة المستحقات'],['انتهاء عقد',names[10],'المالية','مسودة','مراجعة تاريخ الإشعار']]),
}

export const modules:Record<string,{ title:string; desc:string; action:string; field:string; statuses:string[] }> = {
  leave:{title:'إدارة الإجازات',desc:'تابع طلبات الإجازة وأرصدة الموظفين من مكان واحد.',action:'طلب إجازة',field:'نوع الإجازة',statuses:['قيد المراجعة','بانتظار الموافقة','معاد للتعديل','معتمد','مرفوض','ملغى']},
  attendance:{title:'الحضور والانصراف',desc:'راجع سجلات الدوام وحالات التأخر والغياب.',action:'إضافة سجل',field:'اسم السجل',statuses:['حاضر','متأخر','غائب','بانتظار الانصراف']},
  documents:{title:'مستندات الموظفين',desc:'نظّم مستندات الموظفين وراجع إصدارات الملفات.',action:'رفع مستند',field:'اسم المستند',statuses:['ساري','منتهي','قيد المراجعة']},
  needs:{title:'الاحتياج الوظيفي',desc:'أدر طلبات الاحتياج الوظيفي وتابع مراحل الموافقة.',action:'طلب احتياج جديد',field:'المسمى الوظيفي',statuses:['قيد المراجعة','بانتظار الموافقة','معاد للتعديل','معتمد','مرفوض','ملغى']},
  jobs:{title:'الشواغر والمرشحون',desc:'أدر الشواغر المفتوحة وطلبات الترشيح الداخلية.',action:'إضافة شاغر',field:'المسمى الوظيفي',statuses:['مفتوح','قيد الفرز','مغلق']},
  candidates:{title:'الشواغر والمرشحون',desc:'تابع طلبات المرشحين ومراحل الفرز الداخلي.',action:'إضافة مرشح',field:'الوظيفة المطلوبة',statuses:['قيد المراجعة','مرشح للمقابلة','تمت المقابلة','عرض عمل','تم التعيين','مرفوض']},
  interviews:{title:'المقابلات والتقييم',desc:'جدول المقابلات ووثّق تقييمات المرشحين.',action:'جدولة مقابلة',field:'عنوان المقابلة',statuses:['مجدول','مكتمل','ملغى']},
  offers:{title:'العروض والتعيين',desc:'تابع عروض العمل واستكمل إجراءات التعيين.',action:'إنشاء عرض عمل',field:'عنوان العرض',statuses:['بانتظار الرد','مقبول','مرفوض','تم التعيين']},
  orgUnits:{title:'الإدارات والأقسام والمسميات',desc:'إدارة دليل البنية التنظيمية.',action:'إضافة عنصر تنظيمي',field:'اسم العنصر',statuses:['نشط','غير نشط']},
  performance:{title:'إدارة الأداء',desc:'تابع الأهداف والتقييمات الدورية وخطط تحسين الأداء.',action:'إضافة تقييم',field:'عنوان التقييم أو الخطة',statuses:['مسودة','قيد التقييم','مكتمل']},
  training:{title:'التدريب والتطوير',desc:'تابع البرامج التدريبية والمهارات وخطط التطوير المهني.',action:'إضافة تسجيل تدريبي',field:'اسم البرنامج',statuses:['مسجل','قيد التنفيذ','مكتمل','ملغى']},
  benefits:{title:'المزايا والتأمينات',desc:'أدر التغطيات والمزايا والاستحقاقات الداخلية.',action:'إضافة ميزة',field:'اسم الميزة أو التأمين',statuses:['قيد المراجعة','ساري','منتهي','مرفوض']},
  payroll:{title:'الرواتب والتعويضات',desc:'راجع مسيرات الرواتب والبدلات والخصومات والعمل الإضافي.',action:'إضافة بند راتب',field:'عنوان البند',statuses:['مسودة','قيد المراجعة','معتمد','مصروف']},
  offboarding:{title:'إنهاء الخدمة',desc:'تابع الاستقالات وانتهاء العقود وتسليم العهد والمخالصة.',action:'فتح حالة إنهاء خدمة',field:'نوع إنهاء الخدمة',statuses:['مسودة','قيد المخالصة','مكتمل','ملغى']},
}

type Spec = [key:string,label:string,type?:string,required?:boolean]
export const formFields:Record<string,Spec[]> = {
  leave:[['start','تاريخ بدء الإجازة','date',true],['end','تاريخ نهاية الإجازة','date',true]],
  needs:[['slots','عدد الوظائف','number',true],['contract','نوع العقد'],['justification','مبررات الاحتياج','textarea']],
  jobs:[['location','مقر العمل'],['deadline','إغلاق التقديم','date'],['requirements','متطلبات الوظيفة','textarea']],
  candidates:[['email','البريد الإلكتروني','email'],['experience','سنوات الخبرة','number'],['screening','ملاحظات الفرز','textarea']],
  interviews:[['schedule','تاريخ ووقت المقابلة','datetime-local',true],['panel','لجنة المقابلة'],['score','التقييم من 5','number'],['feedback','ملاحظات المقابلة','textarea']],
  offers:[['salary','الراتب الشهري (ر.س)','number',true],['start','تاريخ المباشرة','date',true],['expiry','آخر موعد للرد','date',true],['contract','نوع العقد',undefined,true]],
  attendance:[['in','وقت الحضور','time'],['out','وقت الانصراف','time']],
  documents:[['expiry','تاريخ الانتهاء','date'],['category','تصنيف المستند']],
  performance:[['cycle','فترة التقييم'],['goals','الأهداف ومؤشرات القياس','textarea'],['score','التقييم من 5','number'],['plan','خطة تحسين الأداء','textarea']],
  training:[['provider','الجهة التدريبية'],['start','تاريخ البداية','date'],['hours','الساعات التدريبية','number'],['skills','المهارات وخطة التطوير','textarea']],
  benefits:[['provider','مزود الخدمة'],['policy','رقم الوثيقة أو الاستحقاق'],['expiry','تاريخ انتهاء التغطية','date']],
  payroll:[['month','شهر المسير','month',true],['base','الراتب الأساسي (ر.س)','number',true],['allowance','البدلات (ر.س)','number'],['overtime','العمل الإضافي (ر.س)','number'],['deduction','الخصومات (ر.س)','number']],
  offboarding:[['last','آخر يوم عمل','date',true],['assets','تسليم العهد','check'],['clearance','اعتماد المخالصة','check']],
}
export const requestKinds=['leave','needs']
export const waiting=['قيد المراجعة','بانتظار الموافقة']
export const payrollNet=(v:Entry['values'])=>Number(v?.base||0)+Number(v?.allowance||0)+Number(v?.overtime||0)-Number(v?.deduction||0)
