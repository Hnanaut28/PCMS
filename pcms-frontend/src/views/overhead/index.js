"use strict";
const overheadView = {
  columns: ["Tiêu thức phân bổ"],
  description: "Ghi nhận chi phí chung theo kế hoạch hoặc phân bổ theo kỳ.",
  fields(c) {
    return [
      field(
        "Tiêu thức phân bổ",
        "basis",
        select(
          "basis",
          options(
            [
              ["output", "Sản lượng kế hoạch"],
              ["hours", "Giờ công"],
            ],
            c?.basis === "hours" ? "hours" : "output",
          ),
        ),
      ),
    ];
  },
};

function overheadPage() {
  return costPage("overhead");
}
