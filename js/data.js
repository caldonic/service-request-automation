/* 初始案件資料。日期以「今天」為基準產生。 */
(function (root) {
  "use strict";
  var WORKERS = ["阿明師傅", "阿德師傅", "小陳"];
  var AREAS = ["中正區", "大安區", "信義區", "板橋區", "新店區", "中和區", "內湖區", "士林區", "永和區", "三重區"];

  // [名字, 地區, 服務, 項目或數量, 屋齡, 樓層, 電梯, 急迫, 狀態, 建立於幾小時前, 排程在幾天後, 師傅, 備註]
  var SEED = [
    ["王先生", 0, "plumbing", ["leak"], 35, 4, false, "soon", "new", 3, null, null, "浴室天花板一直滴水，樓上說不是他們家的，想先請師傅來看"],
    ["林小姐", 1, "aircon", 2, 12, 8, true, "normal", "new", 6, null, null, "新買兩台分離式，裝主臥跟客廳，室外機放後陽台"],
    ["陳太太", 3, "paint", 28, 22, 5, true, "normal", "new", 31, null, null, "全室重新油漆，牆面有些壁癌，家具會先搬走"],
    ["張家豪", 4, "plumbing", ["trip", "faucet"], 18, 2, false, "urgent", "contacted", 20, null, null, "廚房插座一插電鍋就跳電，順便換流理台水龍頭"],
    ["黃小姐", 6, "cabinet", 8, 8, 12, true, "normal", "contacted", 52, null, null, "主臥衣櫃做到頂，週末才在家"],
    ["吳太太", 2, "bathroom", 1, 32, 3, false, "normal", "scheduled", 117, 0, "阿德師傅", "已到場看過，拆除後改乾濕分離，管委會已申請"],
    ["劉小姐", 5, "plumbing", ["toilet"], 15, 6, true, "soon", "scheduled", 26, 0, "阿明師傅", "馬桶水箱一直流水，下午 2 點後在家"],
    ["蔡佩君", 7, "aircon", 1, 5, 9, true, "normal", "scheduled", 71, 1, "小陳", "舊窗型機拆除，換分離式"],
    ["鄭太太", 8, "paint", 12, 40, 4, false, "normal", "working", 196, 0, "小陳", "兩間房間跟走廊，舊漆有剝落"],
    ["許先生", 9, "plumbing", ["heater"], 20, 3, false, "normal", "done", 263, -3, "阿明師傅", "瓦斯熱水器換成電熱水器，舊機請幫忙回收"]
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
        id: "R" + (25361 + i), name: s[0], area: AREAS[s[1]], service: s[2], req: req,
        status: s[8], createdAt: created.toISOString(), contactedAt: s[8] === "new" ? null : created.toISOString(),
        date: date, worker: s[11], note: s[12], est: est.error ? null : { low: est.low, high: est.high }, site: !!est.site
      };
    });
  }

  root.SeedData = { WORKERS: WORKERS, AREAS: AREAS, build: build };
})(this);
