/* 示範資料：人名、地區、案件都是虛構的。日期以「今天」為基準產生，示範永遠是新的。 */
(function (root) {
  "use strict";
  var WORKERS = ["阿明師傅", "阿德師傅", "小陳"];
  var AREAS = ["中正區", "大安區", "信義區", "板橋區", "新店區", "中和區", "內湖區", "士林區", "永和區", "三重區"];

  // [名字, 地區, 服務, 項目或數量, 屋齡, 樓層, 電梯, 急迫, 狀態, 建立於幾小時前, 排程在幾天後, 師傅, 備註]
  var SEED = [
    ["王先生", 0, "plumbing", ["leak"], 35, 4, false, "soon", "new", 3, null, null, "浴室天花板在滴水，樓上說不是他們"],
    ["林小姐", 1, "aircon", 2, 12, 8, true, "normal", "new", 6, null, null, "新買兩台分離式，要裝主臥和客廳"],
    ["陳太太", 3, "paint", 28, 22, 5, true, "normal", "new", 30, null, null, "全室重新油漆，家具會先搬走"],
    ["張先生", 4, "plumbing", ["trip", "faucet"], 18, 2, false, "urgent", "contacted", 20, null, null, "廚房插座跳電"],
    ["黃小姐", 6, "cabinet", 8, 8, 12, true, "normal", "contacted", 50, null, null, "主臥衣櫃，想要到頂"],
    ["吳先生", 2, "bathroom", 1, 32, 3, false, "normal", "scheduled", 120, 0, "阿德師傅", "現場看過，拆除後改乾濕分離"],
    ["劉小姐", 5, "plumbing", ["toilet"], 15, 6, true, "soon", "scheduled", 26, 0, "阿明師傅", "馬桶一直在流水"],
    ["蔡先生", 7, "aircon", 1, 5, 9, true, "normal", "scheduled", 70, 1, "小陳", "舊機拆除換新"],
    ["鄭太太", 8, "paint", 12, 40, 4, false, "normal", "working", 200, 0, "小陳", "兩間房間和走廊"],
    ["許先生", 9, "plumbing", ["heater"], 20, 3, false, "normal", "done", 260, -3, "阿明師傅", "換成電熱水器"]
  ];

  function build(now) {
    var C = root.Calc;
    return SEED.map(function (s, i) {
      var req = { service: s[2], houseAge: s[4], floor: s[5], elevator: s[6], urgency: s[7] };
      if (Array.isArray(s[3])) req.items = s[3]; else req.qty = s[3];
      var created = new Date(now.getTime() - s[9] * 3600 * 1000);
      var date = null;
      if (s[10] !== null) { var d = new Date(now.getTime()); d.setDate(d.getDate() + s[10]); date = C.ymd(d); }
      var est = C.estimate(req);
      return {
        id: "R" + (1001 + i), name: s[0], area: AREAS[s[1]], service: s[2], req: req,
        status: s[8], createdAt: created.toISOString(), contactedAt: s[8] === "new" ? null : created.toISOString(),
        date: date, worker: s[11], note: s[12], est: est.error ? null : { low: est.low, high: est.high }, site: !!est.site
      };
    });
  }

  root.DemoData = { WORKERS: WORKERS, AREAS: AREAS, build: build };
})(this);
