// Auto-synced from data/radicals_levels.json & data/strokes_levels.json
window.HZ = window.HZ || {};
window.HZ.DATA = {
  radicals: {
  "schema_version": "1.0",
  "mode": "radical",
  "mode_name": "偏旁突围（主力模式）",
  "mode_desc": "在战区精准搜集目标偏旁部件，避开形近干扰靶，回到中央撤离台拖动拼出完整汉字！",
  "levels": [
    {
      "id": "rad_01",
      "level_no": 1,
      "codename": "行动01 · 初露锋芒",
      "subtitle": "新手教学关 · 单字快速体验搜打撤",
      "difficulty": 1,
      "prep_seconds": 6,
      "backpack_slots": 4,
      "par_time_sec": {
        "S": 28,
        "A": 45,
        "B": 70
      },
      "arena_config": {
        "max_targets_on_field": 6,
        "shielded_target_ratio": 0.25,
        "decoy_ratio": 0.35,
        "target_speed": 48,
        "respawn_interval_sec": 2.4
      },
      "targets": [
        {
          "char": "初",
          "pinyin": "chū",
          "layout": "left-right",
          "meaning": "衣字旁加一把刀，拿刀裁布做衣服的第一步，就是开始！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "衤",
              "part_name": "衣字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "刀",
              "part_name": "刀"
            }
          ]
        }
      ],
      "required_pool": [
        {
          "part": "衤",
          "part_name": "衣字旁",
          "count": 1,
          "shielded": false
        },
        {
          "part": "刀",
          "part_name": "刀",
          "count": 1,
          "shielded": true
        }
      ],
      "decoys": [
        {
          "part": "礻",
          "part_name": "示字旁",
          "trap_tip": "只有一点是示字旁，初要用两点的衣字旁「衤」！"
        },
        {
          "part": "力",
          "part_name": "力",
          "trap_tip": "上面出头是「力」，「初」右边是不出头的「刀」！"
        }
      ]
    },
    {
      "id": "rad_02",
      "level_no": 2,
      "codename": "行动02 · 双子出击",
      "subtitle": "双字进阶 · 含重复部件收集考验",
      "difficulty": 2,
      "prep_seconds": 7,
      "backpack_slots": 6,
      "par_time_sec": {
        "S": 42,
        "A": 65,
        "B": 95
      },
      "arena_config": {
        "max_targets_on_field": 8,
        "shielded_target_ratio": 0.3,
        "decoy_ratio": 0.38,
        "target_speed": 58,
        "respawn_interval_sec": 2.2
      },
      "targets": [
        {
          "char": "初",
          "pinyin": "chū",
          "layout": "left-right",
          "meaning": "衣字旁 + 刀 = 裁衣之始，开始的意思。",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "衤",
              "part_name": "衣字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "刀",
              "part_name": "刀"
            }
          ]
        },
        {
          "char": "多",
          "pinyin": "duō",
          "layout": "top-bottom",
          "meaning": "两个「夕」叠在一起，数量很多！记得打两份「夕」哦！",
          "slots": [
            {
              "slot_id": "top",
              "label": "上部件",
              "part": "夕",
              "part_name": "夕"
            },
            {
              "slot_id": "bottom",
              "label": "下部件",
              "part": "夕",
              "part_name": "夕"
            }
          ]
        }
      ],
      "required_pool": [
        {
          "part": "衤",
          "part_name": "衣字旁",
          "count": 1,
          "shielded": false
        },
        {
          "part": "刀",
          "part_name": "刀",
          "count": 1,
          "shielded": true
        },
        {
          "part": "夕",
          "part_name": "夕",
          "count": 2,
          "shielded": true
        }
      ],
      "decoys": [
        {
          "part": "礻",
          "part_name": "示字旁",
          "trap_tip": "少一点是示字旁，不是衣字旁！"
        },
        {
          "part": "力",
          "part_name": "力",
          "trap_tip": "出头是「力」，不是「刀」！"
        },
        {
          "part": "歹",
          "part_name": "歹",
          "trap_tip": "多了一横是「歹」，不是「夕」！"
        },
        {
          "part": "月",
          "part_name": "月",
          "trap_tip": "这是月亮的「月」，「多」由两个「夕」组成！"
        }
      ]
    },
    {
      "id": "rad_03",
      "level_no": 3,
      "codename": "行动03 · 火眼金睛",
      "subtitle": "三字辨析 · 专治衤/礻与刀/力形近混淆",
      "difficulty": 3,
      "prep_seconds": 8,
      "backpack_slots": 8,
      "par_time_sec": {
        "S": 58,
        "A": 85,
        "B": 120
      },
      "arena_config": {
        "max_targets_on_field": 9,
        "shielded_target_ratio": 0.35,
        "decoy_ratio": 0.35,
        "target_speed": 66,
        "respawn_interval_sec": 2.0
      },
      "targets": [
        {
          "char": "初",
          "pinyin": "chū",
          "layout": "left-right",
          "meaning": "两点衣字旁「衤」+ 不出头的「刀」= 开始。",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "衤",
              "part_name": "衣字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "刀",
              "part_name": "刀"
            }
          ]
        },
        {
          "char": "礼",
          "pinyin": "lǐ",
          "layout": "left-right",
          "meaning": "一点示字旁「礻」+「乚」= 礼貌、礼物，注意和衣字旁区分！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "礻",
              "part_name": "示字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "乚",
              "part_name": "竖弯钩"
            }
          ]
        },
        {
          "char": "动",
          "pinyin": "dòng",
          "layout": "left-right",
          "meaning": "「云」+ 出头的「力」= 运动、行动！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左部件",
              "part": "云",
              "part_name": "云"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "力",
              "part_name": "力"
            }
          ]
        }
      ],
      "required_pool": [
        {
          "part": "衤",
          "part_name": "衣字旁",
          "count": 1,
          "shielded": true
        },
        {
          "part": "刀",
          "part_name": "刀",
          "count": 1,
          "shielded": false
        },
        {
          "part": "礻",
          "part_name": "示字旁",
          "count": 1,
          "shielded": true
        },
        {
          "part": "乚",
          "part_name": "竖弯钩",
          "count": 1,
          "shielded": false
        },
        {
          "part": "云",
          "part_name": "云",
          "count": 1,
          "shielded": false
        },
        {
          "part": "力",
          "part_name": "力",
          "count": 1,
          "shielded": true
        }
      ],
      "decoys": [
        {
          "part": "土",
          "part_name": "土",
          "trap_tip": "本次任务不需要「土」字旁！"
        },
        {
          "part": "匕",
          "part_name": "匕",
          "trap_tip": "「礼」的右边是「乚」，不是「匕」！"
        },
        {
          "part": "口",
          "part_name": "口",
          "trap_tip": "干扰目标，跳过它节省时间！"
        },
        {
          "part": "木",
          "part_name": "木",
          "trap_tip": "干扰目标，别占背包格子！"
        }
      ]
    },
    {
      "id": "rad_04",
      "level_no": 4,
      "codename": "行动04 · 日月晴清",
      "subtitle": "四字形声 · 区分两点水/三点水与同声旁",
      "difficulty": 4,
      "prep_seconds": 9,
      "backpack_slots": 10,
      "par_time_sec": {
        "S": 78,
        "A": 110,
        "B": 150
      },
      "arena_config": {
        "max_targets_on_field": 10,
        "shielded_target_ratio": 0.4,
        "decoy_ratio": 0.35,
        "target_speed": 74,
        "respawn_interval_sec": 1.8
      },
      "targets": [
        {
          "char": "明",
          "pinyin": "míng",
          "layout": "left-right",
          "meaning": "太阳「日」+ 月亮「月」= 光明！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "日",
              "part_name": "日字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "月",
              "part_name": "月"
            }
          ]
        },
        {
          "char": "晴",
          "pinyin": "qíng",
          "layout": "left-right",
          "meaning": "有太阳「日」+「青」= 晴天！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "日",
              "part_name": "日字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "青",
              "part_name": "青"
            }
          ]
        },
        {
          "char": "清",
          "pinyin": "qīng",
          "layout": "left-right",
          "meaning": "三点水「氵」+「青」= 清水、清澈！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "氵",
              "part_name": "三点水"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "青",
              "part_name": "青"
            }
          ]
        },
        {
          "char": "好",
          "pinyin": "hǎo",
          "layout": "left-right",
          "meaning": "「女」+「子」= 美好、友好！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "女",
              "part_name": "女字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "子",
              "part_name": "子"
            }
          ]
        }
      ],
      "required_pool": [
        {
          "part": "日",
          "part_name": "日字旁",
          "count": 2,
          "shielded": false
        },
        {
          "part": "月",
          "part_name": "月",
          "count": 1,
          "shielded": false
        },
        {
          "part": "青",
          "part_name": "青",
          "count": 2,
          "shielded": true
        },
        {
          "part": "氵",
          "part_name": "三点水",
          "count": 1,
          "shielded": true
        },
        {
          "part": "女",
          "part_name": "女字旁",
          "count": 1,
          "shielded": false
        },
        {
          "part": "子",
          "part_name": "子",
          "count": 1,
          "shielded": false
        }
      ],
      "decoys": [
        {
          "part": "目",
          "part_name": "目字旁",
          "trap_tip": "里面两横是眼睛的「目」，晴和明用一横的「日」！"
        },
        {
          "part": "冫",
          "part_name": "两点水",
          "trap_tip": "两点水常和冰冷有关，「清」要用三点水「氵」！"
        },
        {
          "part": "了",
          "part_name": "了",
          "trap_tip": "少了中间一横是「了」，不是「子」！"
        },
        {
          "part": "马",
          "part_name": "马",
          "trap_tip": "这关没有「妈」，不用带「马」！"
        }
      ]
    },
    {
      "id": "rad_05",
      "level_no": 5,
      "codename": "行动05 · 造字特工",
      "subtitle": "终极五字大撤离 · 综合辨析冲榜",
      "difficulty": 5,
      "prep_seconds": 10,
      "backpack_slots": 12,
      "par_time_sec": {
        "S": 98,
        "A": 135,
        "B": 180
      },
      "arena_config": {
        "max_targets_on_field": 12,
        "shielded_target_ratio": 0.45,
        "decoy_ratio": 0.35,
        "target_speed": 82,
        "respawn_interval_sec": 1.6
      },
      "targets": [
        {
          "char": "初",
          "pinyin": "chū",
          "layout": "left-right",
          "meaning": "衣字旁「衤」+「刀」= 开始。",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "衤",
              "part_name": "衣字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "刀",
              "part_name": "刀"
            }
          ]
        },
        {
          "char": "多",
          "pinyin": "duō",
          "layout": "top-bottom",
          "meaning": "两个「夕」叠在一起 = 很多。",
          "slots": [
            {
              "slot_id": "top",
              "label": "上部件",
              "part": "夕",
              "part_name": "夕"
            },
            {
              "slot_id": "bottom",
              "label": "下部件",
              "part": "夕",
              "part_name": "夕"
            }
          ]
        },
        {
          "char": "休",
          "pinyin": "xiū",
          "layout": "left-right",
          "meaning": "单人旁「亻」靠在树「木」旁 = 休息！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "亻",
              "part_name": "单人旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "木",
              "part_name": "木"
            }
          ]
        },
        {
          "char": "林",
          "pinyin": "lín",
          "layout": "left-right",
          "meaning": "两棵树「木」+「木」= 树林！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左部件",
              "part": "木",
              "part_name": "木"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "木",
              "part_name": "木"
            }
          ]
        },
        {
          "char": "妈",
          "pinyin": "mā",
          "layout": "left-right",
          "meaning": "女字旁「女」+「马」= 妈妈！",
          "slots": [
            {
              "slot_id": "left",
              "label": "左偏旁",
              "part": "女",
              "part_name": "女字旁"
            },
            {
              "slot_id": "right",
              "label": "右部件",
              "part": "马",
              "part_name": "马"
            }
          ]
        }
      ],
      "required_pool": [
        {
          "part": "衤",
          "part_name": "衣字旁",
          "count": 1,
          "shielded": true
        },
        {
          "part": "刀",
          "part_name": "刀",
          "count": 1,
          "shielded": false
        },
        {
          "part": "夕",
          "part_name": "夕",
          "count": 2,
          "shielded": false
        },
        {
          "part": "亻",
          "part_name": "单人旁",
          "count": 1,
          "shielded": true
        },
        {
          "part": "木",
          "part_name": "木",
          "count": 3,
          "shielded": true
        },
        {
          "part": "女",
          "part_name": "女字旁",
          "count": 1,
          "shielded": false
        },
        {
          "part": "马",
          "part_name": "马",
          "count": 1,
          "shielded": true
        }
      ],
      "decoys": [
        {
          "part": "礻",
          "part_name": "示字旁",
          "trap_tip": "少一点是示字旁，不是衣字旁！"
        },
        {
          "part": "彳",
          "part_name": "双人旁",
          "trap_tip": "这是双人旁，「休」用的是单人旁「亻」！"
        },
        {
          "part": "禾",
          "part_name": "禾木旁",
          "trap_tip": "头顶多了一撇是「禾」，树林要用「木」！"
        },
        {
          "part": "力",
          "part_name": "力",
          "trap_tip": "出头是「力」，不是「刀」！"
        },
        {
          "part": "鸟",
          "part_name": "鸟",
          "trap_tip": "干扰项！妈妈的右边是「马」不是「鸟」！"
        }
      ]
    }
  ]
},
  strokes: {
  "schema_version": "1.0",
  "mode": "stroke",
  "mode_name": "单字笔画（进阶模式）",
  "mode_desc": "把单个汉字拆解为独立笔画零件，在战区搜集对应笔画靶，回撤离台按正确位置与笔顺拼出完整汉字！",
  "stroke_catalog": {
    "heng": {
      "name": "横",
      "short": "一",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 10 34 L 54 30"
    },
    "shu": {
      "name": "竖",
      "short": "丨",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 32 10 L 32 54"
    },
    "pie": {
      "name": "撇",
      "short": "丿",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 46 12 Q 36 34 16 52"
    },
    "na": {
      "name": "捺",
      "short": "㇏",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 16 14 Q 32 36 52 50"
    },
    "dian": {
      "name": "点",
      "short": "丶",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 24 22 Q 34 32 42 44"
    },
    "hengpie": {
      "name": "横撇",
      "short": "㇇",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 14 20 L 48 16 Q 36 36 16 52"
    },
    "hengzhe": {
      "name": "横折",
      "short": "𠃍",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 14 18 L 48 16 L 46 52"
    },
    "hengzhegou": {
      "name": "横折钩",
      "short": "𠃌",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 12 18 L 50 15 L 44 52 L 32 44"
    },
    "piedian": {
      "name": "撇点",
      "short": "𡿨",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 34 10 L 18 36 L 46 52"
    },
    "wangou": {
      "name": "弯钩",
      "short": "㇁",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 30 12 Q 42 32 34 52 L 22 44"
    },
    "shuwangou": {
      "name": "竖弯钩",
      "short": "乚",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 18 12 L 18 44 Q 18 52 30 52 L 48 52 L 50 40"
    },
    "ti": {
      "name": "提",
      "short": "㇀",
      "svg_viewbox": "0 0 64 64",
      "svg_path": "M 14 44 L 50 22"
    }
  },
  "levels": [
    {
      "id": "stk_01",
      "level_no": 1,
      "codename": "笔画01 · 初（7笔）",
      "char": "初",
      "pinyin": "chū",
      "stroke_count": 7,
      "meaning": "先写左边的衣字旁（5笔），再写右边的刀（2笔），一共 7 笔！",
      "prep_seconds": 8,
      "backpack_slots": 9,
      "par_time_sec": {
        "S": 50,
        "A": 75,
        "B": 110
      },
      "arena_config": {
        "max_targets_on_field": 9,
        "shielded_target_ratio": 0.3,
        "decoy_ratio": 0.3,
        "target_speed": 56,
        "respawn_interval_sec": 2.0
      },
      "strokes_in_order": [
        {
          "order": 1,
          "type": "dian",
          "label": "第1笔·点（衣字旁顶）",
          "path_in_grid": "M 27 14 Q 31 19 34 23"
        },
        {
          "order": 2,
          "type": "hengpie",
          "label": "第2笔·横撇",
          "path_in_grid": "M 15 36 L 41 28 Q 28 48 11 69"
        },
        {
          "order": 3,
          "type": "shu",
          "label": "第3笔·竖",
          "path_in_grid": "M 31 46 L 31 86"
        },
        {
          "order": 4,
          "type": "pie",
          "label": "第4笔·短撇",
          "path_in_grid": "M 45 43 L 34 53"
        },
        {
          "order": 5,
          "type": "dian",
          "label": "第5笔·右点",
          "path_in_grid": "M 34 55 L 44 64"
        },
        {
          "order": 6,
          "type": "hengzhegou",
          "label": "第6笔·横折钩（刀）",
          "path_in_grid": "M 53 31 L 87 27 L 79 84 L 68 76"
        },
        {
          "order": 7,
          "type": "pie",
          "label": "第7笔·长撇（刀）",
          "path_in_grid": "M 67 31 Q 63 62 47 86"
        }
      ],
      "required_counts": {
        "dian": 2,
        "hengpie": 1,
        "shu": 1,
        "pie": 2,
        "hengzhegou": 1
      },
      "decoy_types": [
        "heng",
        "na",
        "shuwangou"
      ]
    },
    {
      "id": "stk_02",
      "level_no": 2,
      "codename": "笔画02 · 多（6笔）",
      "char": "多",
      "pinyin": "duō",
      "stroke_count": 6,
      "meaning": "上下两个相同的「夕」，每个「夕」都是：撇、横撇、点，一共 6 笔！",
      "prep_seconds": 8,
      "backpack_slots": 8,
      "par_time_sec": {
        "S": 45,
        "A": 68,
        "B": 100
      },
      "arena_config": {
        "max_targets_on_field": 9,
        "shielded_target_ratio": 0.3,
        "decoy_ratio": 0.32,
        "target_speed": 60,
        "respawn_interval_sec": 2.0
      },
      "strokes_in_order": [
        {
          "order": 1,
          "type": "pie",
          "label": "第1笔·上撇",
          "path_in_grid": "M 46 12 Q 38 24 25 35"
        },
        {
          "order": 2,
          "type": "hengpie",
          "label": "第2笔·上横撇",
          "path_in_grid": "M 43 20 L 66 17 Q 54 38 26 52"
        },
        {
          "order": 3,
          "type": "dian",
          "label": "第3笔·上点",
          "path_in_grid": "M 38 30 L 49 38"
        },
        {
          "order": 4,
          "type": "pie",
          "label": "第4笔·下撇",
          "path_in_grid": "M 54 46 Q 44 60 28 72"
        },
        {
          "order": 5,
          "type": "hengpie",
          "label": "第5笔·下横撇",
          "path_in_grid": "M 50 55 L 74 52 Q 60 76 26 90"
        },
        {
          "order": 6,
          "type": "dian",
          "label": "第6笔·下点",
          "path_in_grid": "M 43 66 L 56 75"
        }
      ],
      "required_counts": {
        "pie": 2,
        "hengpie": 2,
        "dian": 2
      },
      "decoy_types": [
        "heng",
        "shu",
        "na"
      ]
    },
    {
      "id": "stk_03",
      "level_no": 3,
      "codename": "笔画03 · 好（6笔）",
      "char": "好",
      "pinyin": "hǎo",
      "stroke_count": 6,
      "meaning": "左边「女」3 笔（撇点、撇、横），右边「子」3 笔（横撇、弯钩、横）！",
      "prep_seconds": 8,
      "backpack_slots": 8,
      "par_time_sec": {
        "S": 48,
        "A": 72,
        "B": 105
      },
      "arena_config": {
        "max_targets_on_field": 9,
        "shielded_target_ratio": 0.35,
        "decoy_ratio": 0.35,
        "target_speed": 64,
        "respawn_interval_sec": 1.9
      },
      "strokes_in_order": [
        {
          "order": 1,
          "type": "piedian",
          "label": "第1笔·撇点（女）",
          "path_in_grid": "M 29 18 L 19 56 L 44 74"
        },
        {
          "order": 2,
          "type": "pie",
          "label": "第2笔·撇（女）",
          "path_in_grid": "M 42 36 Q 36 62 16 82"
        },
        {
          "order": 3,
          "type": "heng",
          "label": "第3笔·横（女）",
          "path_in_grid": "M 12 46 L 47 38"
        },
        {
          "order": 4,
          "type": "hengpie",
          "label": "第4笔·横撇（子）",
          "path_in_grid": "M 56 22 L 82 20 L 68 38"
        },
        {
          "order": 5,
          "type": "wangou",
          "label": "第5笔·弯钩（子）",
          "path_in_grid": "M 68 38 Q 76 62 69 86 L 58 78"
        },
        {
          "order": 6,
          "type": "heng",
          "label": "第6笔·横（子）",
          "path_in_grid": "M 49 52 L 89 50"
        }
      ],
      "required_counts": {
        "piedian": 1,
        "pie": 1,
        "heng": 2,
        "hengpie": 1,
        "wangou": 1
      },
      "decoy_types": [
        "dian",
        "shu",
        "na"
      ]
    },
    {
      "id": "stk_04",
      "level_no": 4,
      "codename": "笔画04 · 休（6笔）",
      "char": "休",
      "pinyin": "xiū",
      "stroke_count": 6,
      "meaning": "左边单人旁 2 笔（撇、竖），右边「木」4 笔（横、竖、撇、捺）！",
      "prep_seconds": 8,
      "backpack_slots": 8,
      "par_time_sec": {
        "S": 48,
        "A": 72,
        "B": 105
      },
      "arena_config": {
        "max_targets_on_field": 9,
        "shielded_target_ratio": 0.35,
        "decoy_ratio": 0.35,
        "target_speed": 68,
        "respawn_interval_sec": 1.9
      },
      "strokes_in_order": [
        {
          "order": 1,
          "type": "pie",
          "label": "第1笔·撇（亻）",
          "path_in_grid": "M 34 16 Q 26 36 14 54"
        },
        {
          "order": 2,
          "type": "shu",
          "label": "第2笔·竖（亻）",
          "path_in_grid": "M 27 36 L 27 86"
        },
        {
          "order": 3,
          "type": "heng",
          "label": "第3笔·横（木）",
          "path_in_grid": "M 42 38 L 86 36"
        },
        {
          "order": 4,
          "type": "shu",
          "label": "第4笔·竖（木）",
          "path_in_grid": "M 64 14 L 64 88"
        },
        {
          "order": 5,
          "type": "pie",
          "label": "第5笔·撇（木）",
          "path_in_grid": "M 64 38 Q 54 62 39 78"
        },
        {
          "order": 6,
          "type": "na",
          "label": "第6笔·捺（木）",
          "path_in_grid": "M 64 38 Q 74 62 89 78"
        }
      ],
      "required_counts": {
        "pie": 2,
        "shu": 2,
        "heng": 1,
        "na": 1
      },
      "decoy_types": [
        "dian",
        "hengzhegou",
        "ti"
      ]
    },
    {
      "id": "stk_05",
      "level_no": 5,
      "codename": "笔画05 · 明（8笔）",
      "char": "明",
      "pinyin": "míng",
      "stroke_count": 8,
      "meaning": "左边「日」4 笔，右边「月」4 笔，一共 8 笔，里面有 4 个横哦！",
      "prep_seconds": 9,
      "backpack_slots": 10,
      "par_time_sec": {
        "S": 62,
        "A": 90,
        "B": 130
      },
      "arena_config": {
        "max_targets_on_field": 10,
        "shielded_target_ratio": 0.4,
        "decoy_ratio": 0.35,
        "target_speed": 72,
        "respawn_interval_sec": 1.8
      },
      "strokes_in_order": [
        {
          "order": 1,
          "type": "shu",
          "label": "第1笔·竖（日）",
          "path_in_grid": "M 18 24 L 18 72"
        },
        {
          "order": 2,
          "type": "hengzhe",
          "label": "第2笔·横折（日）",
          "path_in_grid": "M 18 24 L 42 22 L 42 70"
        },
        {
          "order": 3,
          "type": "heng",
          "label": "第3笔·中横（日）",
          "path_in_grid": "M 19 46 L 41 45"
        },
        {
          "order": 4,
          "type": "heng",
          "label": "第4笔·底横（日）",
          "path_in_grid": "M 19 69 L 41 68"
        },
        {
          "order": 5,
          "type": "pie",
          "label": "第5笔·撇（月）",
          "path_in_grid": "M 57 18 Q 57 58 46 86"
        },
        {
          "order": 6,
          "type": "hengzhegou",
          "label": "第6笔·横折钩（月）",
          "path_in_grid": "M 57 18 L 83 16 L 83 86 L 73 79"
        },
        {
          "order": 7,
          "type": "heng",
          "label": "第7笔·上横（月）",
          "path_in_grid": "M 57 40 L 82 39"
        },
        {
          "order": 8,
          "type": "heng",
          "label": "第8笔·下横（月）",
          "path_in_grid": "M 56 58 L 82 57"
        }
      ],
      "required_counts": {
        "shu": 1,
        "hengzhe": 1,
        "heng": 4,
        "pie": 1,
        "hengzhegou": 1
      },
      "decoy_types": [
        "dian",
        "na",
        "hengpie"
      ]
    }
  ]
}
};
