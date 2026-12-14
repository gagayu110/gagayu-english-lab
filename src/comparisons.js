// Short, parallel contexts for the comparison panel. Every link must open a built-in card.
Gagayu.compareGroups = [
  [
    '课',
    [
      ['class', '指一堂课或一起上课的班级。', 'Our class meets in Room 5.', '我们班在五号教室上课。'],
      ['lesson', '聚焦一次具体的教学内容。', 'Today’s lesson is about rhythm.', '今天这节课讲节奏。'],
      ['subject', '学校里学的一门学科。', 'Which subject do you enjoy most?', '你最喜欢哪门学科？'],
      ['course', '由多次课组成的课程。', 'The course lasts six weeks.', '这门课上六周。'],
    ],
  ],
  [
    '看',
    [
      [
        'look',
        '把目光转向某处，常用 look at。',
        'Look at the sky above the trees.',
        '看看树梢上方的天空。',
      ],
      ['see', '强调眼睛看到了什么。', 'Can you see the moon yet?', '现在看得见月亮了吗？'],
      ['watch', '留意一段时间内的动作或变化。', 'We watched the clouds drift by.', '我们看着云朵飘过。'],
    ],
  ],
  [
    '听',
    [
      ['hear', '声音传到了耳朵里。', 'I heard a bell across the lake.', '我听到湖对面传来的钟声。'],
      ['listen', '主动把注意力放在声音上，常用 listen to。', 'Listen to the echo.', '仔细听听回声。'],
    ],
  ],
  [
    '学习',
    [
      ['learn', '可以强调学会了什么。', 'I learned to tune my guitar.', '我学会了给吉他调音。'],
      ['study', '可以强调花时间研习的过程。', 'I study music on Fridays.', '我每周五学习音乐。'],
    ],
  ],
  [
    '说',
    [
      ['say', '重点在说出的内容。', 'What did the guide say?', '导游说了什么？'],
      ['tell', '交代信息时常直接接听者。', 'Tell me where to meet you.', '告诉我在哪里跟你碰面。'],
      ['speak', '可指使用某种语言。', 'Does the guide speak Cantonese?', '导游会说粤语吗？'],
      ['talk', '常指谈话或交流。', 'We talked about the trip over tea.', '我们边喝茶边聊这次旅行。'],
    ],
  ],
  [
    '工作',
    [
      ['job', '一份具体的工作或职位。', 'My first job was at a bakery.', '我的第一份工作是在面包店。'],
      [
        'career',
        '跨越一段时间的职业经历。',
        'That summer shaped my career.',
        '那个夏天影响了我的职业生涯。',
      ],
    ],
  ],
  [
    '家',
    [
      ['house', '这里指一栋住宅。', 'The house has a blue gate.', '这栋房子有一道蓝色大门。'],
      [
        'home',
        '这里侧重生活的地方或归属感。',
        'This city feels like home now.',
        '现在这座城市让我有了家的感觉。',
      ],
    ],
  ],
  [
    '借',
    [
      [
        'borrow',
        '从对方那里借入，常用 borrow … from。',
        'May I borrow a pen from you?',
        '我可以向你借支笔吗？',
      ],
      [
        'lend',
        '把东西借给对方，常用 lend someone something。',
        'I can lend you my blue pen.',
        '我可以把我的蓝笔借给你。',
      ],
    ],
  ],
  [
    '带',
    [
      [
        'bring',
        '带到说话者或谈话关注的地点。',
        'Please bring a towel when you come here.',
        '你来这里时请带条毛巾。',
      ],
      ['take', '从这里带去另一个地方。', 'Take this towel to the pool.', '把这条毛巾带到泳池去。'],
      [
        'carry',
        '关注拿着、背着或运送的动作。',
        'I carried the towels in a basket.',
        '我用篮子提着这些毛巾。',
      ],
    ],
  ],
  [
    '问题',
    [
      ['question', '可以回答的疑问。', 'I have a question about the map.', '关于这张地图，我有个疑问。'],
      [
        'problem',
        '需要解决的困难。',
        'A flat tire was our next problem.',
        '接下来我们遇到的麻烦是轮胎没气了。',
      ],
      ['issue', '需要讨论或处理的事项。', 'We raised the issue of parking.', '我们提出了停车问题。'],
    ],
  ],
].map(([title, rows]) => ({ title, words: rows.map(([w, focus, ex, cn]) => ({ w, focus, ex, cn })) }));
