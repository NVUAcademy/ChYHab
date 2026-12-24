# ChYHab trên máy cá nhân

Chạy `node local.cjs` với Node 22.13 trở lên rồi mở http://localhost:8769/?games=1. Bản tĩnh vẫn dùng được Single, hội thoại mẫu và Word Flip.

- Để đấu trên cùng máy, mở hai cửa sổ (dùng cửa sổ riêng tư cho hồ sơ khác). Chọn bộ từ ở cả hai, mở Meteor Blast → 1v1 → Start. Một người tạo phòng và người kia nhập mã. Hai bên dùng cùng đề từ phần giao nhau của hai bộ. Tối đa 20 câu, 3 tim mỗi người, điểm bằng nhau là hòa. Khi đủ 20 từ, có 14 câu điền chữ, 3 câu Anh → Việt và 3 câu Việt → Anh. Khi thiếu từ, lượt chơi ngắn hơn. Rời trận sẽ hủy phòng. Phòng khách cục bộ chỉ lưu tạm trong RAM. Để chơi từ hai máy qua Internet, xem mục Meteor 1v1 thường trực bên dưới.
- ChyBuddy mặc định dùng kịch bản. Với bộ lớp 8 Unit 1 trộn lớp 7, có 11 tình huống ghép hai từ theo chủ đề, chẳng hạn chọn đường đến trường trong School Life. Tính năng này chỉ hoạt động khi bộ từ đã lọc chứa đủ cả hai từ. Từ đến hạn ôn luôn được ưu tiên. Sau mỗi tình huống có sẵn, lần chọn lại chủ đề đó sẽ lấy ngẫu nhiên từ bộ đang học.
- Chế độ Local AI tùy chọn cần Ollama và qwen3.5:2b có sẵn trên máy. Trong hai lượt luyện từ, ứng dụng tự kiểm tra một số lỗi và chỉ nhờ mô hình hỏi tiếp dựa trên vai và câu vừa viết. Ứng dụng bỏ qua phản hồi không đúng dạng một câu hỏi ngắn hoặc có mốc thời gian mới mà bộ lọc nhận ra. Sau hai lượt này, mô hình có thể dùng vai, chủ đề, hai từ và tối đa sáu tin gần nhất. Mọi yêu cầu chỉ đến mô hình trên 127.0.0.1. Không tự tải mô hình. Nếu phản hồi bị bỏ qua, lỗi, rỗng hoặc quá 20 giây, giao diện sẽ báo và chuyển về kịch bản. Có thể chọn lại Local AI ở màn chủ đề.
- ChyBuddy kiểm tra trước một số mẫu lỗi phổ biến và nhắc từ còn thiếu ở lượt đầu và lượt thử lại. Việc nhận ra từ trong câu chưa xác nhận người học dùng đúng nghĩa. Cả quy tắc và mô hình đều có thể bỏ sót hoặc góp ý sai. Lịch sử nằm trong trình duyệt theo vai, có thể xóa từng cuộc trò chuyện. Không dùng hồ sơ trình duyệt chung cho dữ liệu riêng tư.
- Không đưa máy chủ cục bộ có chức năng hội thoại lên Internet.

## Chơi thử Word Flip

Mở [Word Flip](https://chyhab-word-flip.nvuacademy.workers.dev/). Bộ thử mặc định là Global Success lớp 8 Unit 1 trộn lớp 7. Các trò không còn màn chọn bộ từ. Game tự lấy ngẫu nhiên từ những từ người chơi đã học ở phần học từ (có ưu tiên từ đến hạn ôn). Phần học từ gọi `Practice.setProfile(profile, learned)` để đặt bộ từ đã học. Trong ứng dụng chính, cả ba trò dùng bộ từ đang học của hồ sơ hiện tại. Với CEFR, đánh dấu từ đã học ở mức hiện tại hoặc thấp hơn. Với Global Success, chọn unit đã học tới và có thể trộn từ lớp dưới. Kho hiện tại có các từ chọn lọc lớp 7 và lớp 8.

- **Single** cho xem trước, úp thẻ rồi bắt đầu đếm giờ. Chạm hai thẻ hoặc dùng phím mũi tên và Enter. Mỗi cặp đúng được cộng thời gian. Có từ 3 tới 15 cặp. Khi bộ từ nhỏ hơn yêu cầu, bảng giảm số cặp và hiện thông báo. Từ vòng 9 trở đi, mỗi vòng đủ bộ có 30 thẻ, 6 giây xem trước, 140 giây chơi và tối đa 185 giây sau thưởng.
- **1v1 → Create room → Copy invitation** trên trang thử để mời bạn. Người kia mở liên kết và bấm **Join**. Cũng có thể nhập mã phòng 12 ký tự. Hai bên ghép trên cùng bố cục với phần giao của hai bộ từ. Đồng hồ của từng bên cộng giây theo số cặp ghép đúng. Khi cả hai ghép xong, cùng bấm **Next** để tiếp tục. Bên hết giờ trước khi ghép xong thua, hai bên cùng hết giờ thì hòa. Bấm **Rematch** ở cả hai máy để chơi lại. Nếu mất mạng, giữ nguyên thẻ hoặc tải lại trong thẻ đó. Đồng hồ vẫn chạy trong lúc mất mạng.
- **Quick match** giữ trò ghép nhanh tối đa bốn cặp cũ. Bản tại localhost hỗ trợ hai thẻ trên cùng máy. Dùng trang thử riêng cho hai máy khác nhau.

Máy chủ Word Flip chỉ nhận mã phòng, mã phiên của thẻ, ID từ có sẵn trong kho, thao tác với cặp thẻ và yêu cầu điều khiển trận. Đối thủ chỉ nhận bộ thẻ chung, số cặp đã ghép, trạng thái sẵn sàng và kết quả. Phòng tự dọn sau 30 phút không có thao tác chơi hoặc 3 phút sau khi kết thúc. Chạy `node cloud/word-flip/build.cjs` để đóng gói. Có thể kiểm thử phòng cục bộ với `wrangler dev --local` trong `cloud/word-flip`. Chạy `node --test` ở thư mục gốc để kiểm tra luật chơi và các dịch vụ.

## Bản thử riêng có ví xu

Mở [sân chơi ChyHab](https://chyhab-play.nvuacademy.workers.dev/) bằng hai trình duyệt. Chỉ dùng dữ liệu giả. Các link riêng lẻ của Word Flip, Meteor và ChyBuddy vẫn là những bản độc lập. Ví thử không đổi thành tiền và không liên kết tài khoản trường.

1. Chọn **Ví xu → Tạo ví thử** để bắt đầu với 0 xu. Xem và lưu riêng mã khôi phục 32 ký tự. Không có email để đặt lại mã. Nếu vẫn còn một máy đăng nhập, mục **Bảo mật** cho phép đổi mã và thu hồi các phiên khác.
2. Để dùng **cùng ví** trên máy thứ hai, chọn **Ghép máy** trên máy đầu rồi nhập mã 12 ký tự ở ô **Đã có ví** trên máy thứ hai. Mã dùng một lần trong 5 phút. Ghép máy cho phép chi xu và đổi mã khôi phục. Chỉ ghép thiết bị của mình.
3. Để **đấu 1v1**, mỗi người tạo ví riêng. Chọn cùng trò chơi, vào 1v1, tạo phòng và gửi mã phòng hoặc liên kết mời. Không gửi mã ví. Người còn lại mở liên kết và chọn **Join**. Hai người có cùng tài khoản không thể chiếm hai chỗ. Nếu mất kết nối ngắn, giữ thẻ đang chơi hoặc mở lại trò trong chính thẻ đó.
4. Muốn thử nhanh, mở **Word Flip → Quick match**. Ghép đủ bốn cặp nhận 20 xu và một bình nước. **Cửa hàng** bán ba bình nước với giá 120 xu và hai bạn đồng hành với giá 500 xu mỗi bạn. Mỗi lần tưới tăng 25% một cấp. Hết cấp 5 sẽ hái một bông hoa và trồng cây mới. Số dư, lịch sử, kho, cây và bạn đồng hành theo tài khoản. Mở lại ví để cập nhật ngay từ máy khác.
5. Mặc định là lớp 8 Global Success đến Unit 1 trộn lớp 7. **Ôn thẻ → Để ôn lại** ưu tiên thẻ ở cả ba trò. Bộ thẻ, các đánh dấu ôn tập và lịch sử hội thoại của trang thử chỉ lưu trong thẻ trình duyệt. ChyBuddy dùng hội thoại mẫu, không tính xu. Không nhập dữ liệu học sinh.

### Luật xu

Trình duyệt hiển thị kết quả máy chủ trả về. Máy chủ dùng bảng trong `js/game-rewards.js`. Chỉ các trận đủ bộ mới tính xu. Thiếu từ thì vẫn chơi lượt ngắn. Số dư thấp hơn mức phạt thì chỉ trừ tới 0. Lịch sử hiển thị số thực trừ. Trận bị hủy trước khi có kết quả không tính xu.

- Meteor dùng bảng mô tả bằng chữ. Hai màn mẫu Single hiển thị 30 và 10 xu, khác mức chốt theo mô tả. Single thắng +10, thua −5. Đấu 1v1 thắng +20, thua −10, hòa 0.
- Word Flip dùng bảng từng vòng. Single lần lượt thưởng 5, 6, 8, 10, 12, 14, 16, 18 và từ vòng 9 mỗi vòng 20 xu. Hết giờ giữ tổng các vòng đã hoàn thành. Trong 1v1, người thắng được tổng tới vòng kết thúc. Phạt người thua một nửa từng vòng, làm tròn lên trước khi cộng dồn. Hòa 0.
- Quick match kiểm đủ bốn cặp trên bảng máy chủ đã phát. Mỗi lần hoàn thành chỉ có một phần thưởng. ChyBuddy và lượt Word Flip đang chờ đối thủ không thay đổi ví.

### Chạy và kiểm tra

Ứng dụng đầy đủ giữ bộ dữ liệu mẫu, XP và lịch ôn cũ trên máy. Chạm nút ví trong **Khu vườn** hoặc **Cửa hàng** để dùng ví thử cục bộ. Khi chưa đăng nhập, các trò mới hiển thị mức thưởng dự kiến và trò ghép nhanh cũ giữ thưởng mẫu. Xu mẫu không được chuyển vào ví. Khi đã đăng nhập, bài học cũ chỉ cập nhật tiến độ trên máy, không phát xu vào ví. Ba món có chức năng sử dụng thật được mở cho tài khoản.

- Bản local dùng [SQLite của Node](https://nodejs.org/api/sqlite.html) trong `.local/wallet.sqlite`, tách với dữ liệu Cloudflare. Dùng Node 22.13 trở lên. Máy chủ chỉ lắng nghe loopback. Có thể đặt `CHYHAB_PORT` và `CHYHAB_DB=:memory:` khi kiểm thử. Không dùng hai máy chủ local cùng tên miền để nhận diện hai người, vì cookie chia sẻ giữa các cổng.
- Chạy `node --test` và `node cloud/play/build.cjs` từ thư mục gốc. Chạy `wrangler dev --local` trong `cloud/play` để thử Worker trên máy. `wrangler deploy --dry-run --config wrangler.jsonc --name chyhab-play` kiểm tra đóng gói mà không phát hành. Chỉ thư mục `cloud/play/.site` tạo theo danh sách tệp cho phép được dùng cho giao diện thử. Không có mã nối Qwen hoặc dữ liệu mẫu của ứng dụng đầy đủ trong thư mục đó.
- Worker `chyhab-play` dùng một Durable Object SQLite riêng cho lần thử. Điểm, xu của hai người, vật phẩm và trạng thái trận được ghi trong cùng [giao dịch đồng bộ](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/). Mỗi giao dịch có khóa duy nhất theo tài khoản và sự kiện. Hẹn giờ xử lý trận Word Flip 1v1 hết giờ ngay cả khi cả hai phía đã ngắt kết nối.
- API nhận JSON bằng POST cùng nguồn, kiểm tra [Origin và Fetch Metadata](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) và dùng [cookie phiên](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) HttpOnly, SameSite Strict, Secure trên HTTPS. Phiên hết hạn sau 30 ngày. SQL chỉ giữ bản băm của mã phiên, mã ghép máy và mã khôi phục. Phòng chờ và trận bỏ dở được dọn sau tối đa khoảng 30 phút không hoạt động. Kết quả 1v1 lưu thêm khoảng 3 phút để nhận lại và đấu lại. Lịch sử ví và tài khoản thử được lưu riêng lâu hơn.
- Giới hạn bản thử gồm một kho SQLite, giới hạn tần suất theo địa chỉ mạng và tài khoản ẩn danh. Máy chủ kiểm tra luật và giao dịch. Bộ từ do thiết bị chọn và bảng thẻ cần hiển thị trên thiết bị, nên bản thử chưa xác thực danh tính, tiến độ học hay hành vi chơi của con người. Chưa dùng cho phần thưởng có giá trị thật.

Phông [Nunito](https://fontsource.org/fonts/nunito/use) đi kèm app ở hai bộ Latin và tiếng Việt. Xem giấy phép trong `assets/nunito-OFL.txt`.

## Đối chiếu từ vựng Global Success

Mỗi unit có một nhóm từ chọn lọc. Ba unit ban đầu có nguồn trong js/game-pool.js. Các unit bổ sung theo lớp và số bài dưới đây.

Mỗi lớp có 20 từ chọn lọc cho Unit 1, giữ nguyên mã các từ đã có. Các mục bổ sung đã đối chiếu với [Hobbies lớp 7](https://zim.vn/tu-vung-tieng-anh-7-unit-1), [bảng từ lớp 7](https://vndoc.com/tu-vung-unit-1-lop-7-hobbies-268123), [Leisure time lớp 8](https://vietjack.com/tieng-anh-8-moi/tu-vung-unit-1-lop-8.jsp), [bài Communication](https://zim.vn/tieng-anh-8-unit-1-communication) và [từ vựng Unit 1 lớp 8](https://vndoc.com/tu-vung-unit-1-lop-8-global-success-300313). Các từ CEFR A1 và A2 bổ sung tham chiếu [Oxford 3000 theo CEFR](https://www.oxfordlearnersdictionaries.com/external/pdf/wordlists/oxford-3000-5000/The_Oxford_3000_by_CEFR_level.pdf). Các mức và mã hiện hữu trong ứng dụng được giữ nguyên. Ví dụ, *message* ở lớp 8 Unit 1 là động từ, còn mục CEFR A1 bổ sung là danh từ. Chỉ nghĩa thuộc bộ đã chọn mới có thể xuất hiện trong đề và đáp án nhiễu.

- 7-2 [Unit 2](https://loigiaihay.com/tieng-anh-7-unit-2-tu-vung-a109357.html)
- 7-3 [Unit 3](https://loigiaihay.com/tieng-anh-7-unit-3-tu-vung-a109370.html)
- 7-4 [Unit 4](https://vietjack.com/tieng-anh-7-moi/tu-vung-unit-4-lop-7.jsp)
- 7-5 [Unit 5](https://loigiaihay.com/tieng-anh-7-unit-5-tu-vung-a109496.html)
- 7-6 [Unit 6](https://vietjack.com/tieng-anh-7-moi/tu-vung-unit-6-lop-7.jsp)
- 7-7 [Unit 7](https://vietjack.com/tieng-anh-7-moi/tu-vung-unit-7-lop-7.jsp)
- 7-8 [Unit 8](https://loigiaihay.com/tieng-anh-7-unit-8-tu-vung-a109779.html)
- 7-9 [Unit 9](https://loigiaihay.com/tieng-anh-7-unit-9-tu-vung-a109803.html)
- 7-10 [Unit 10](https://loigiaihay.com/tieng-anh-7-unit-10-tu-vung-a109869.html)
- 7-11 [Unit 11](https://vietjack.com/tieng-anh-7-moi/tu-vung-unit-11-lop-7.jsp)
- 7-12 [Unit 12](https://loigiaihay.com/tieng-anh-7-unit-12-tu-vung-a109952.html)
- 8-3 [Unit 3](https://loigiaihay.com/tieng-anh-8-unit-3-tu-vung-a142143.html)
- 8-4 [Unit 4](https://loigiaihay.com/tieng-anh-8-unit-4-tu-vung-a142312.html)
- 8-5 [Unit 5](https://loigiaihay.com/tieng-anh-8-unit-5-tu-vung-a142313.html)
- 8-6 [Unit 6](https://loigiaihay.com/tieng-anh-8-unit-6-tu-vung-a142431.html)
- 8-7 [Unit 7](https://loigiaihay.com/tieng-anh-8-unit-7-tu-vung-a142432.html)
- 8-8 [Unit 8](https://goctienganh.com/en/global-success/grade-8/unit-8-shopping/)
- 8-9 [Unit 9](https://vietjack.com/tieng-anh-8-moi/tu-vung-unit-9-lop-8.jsp)
- 8-10 [Unit 10](https://loigiaihay.com/tieng-anh-8-unit-10-tu-vung-a142715.html)
- 8-11 [Unit 11](https://vietjack.com/tieng-anh-8-moi/tu-vung-unit-11-lop-8.jsp)
- 8-12 [Unit 12](https://vietjack.com/tieng-anh-8-moi/tu-vung-unit-12-lop-8.jsp)

## Meteor 1v1 thường trực

Máy chủ riêng tại [chyhab-meteor.nvuacademy.workers.dev](https://chyhab-meteor.nvuacademy.workers.dev/) hoạt động độc lập với máy cá nhân. Trang chỉ cho chơi bằng liên kết riêng. Không đưa liên kết có khóa vào repo, ảnh chụp công khai hay kênh hỗ trợ công khai.

1. Mở liên kết thành viên và lưu vào dấu trang. Mỗi thành viên có thể tạo phòng. Bộ từ mặc định là Global Success lớp 8 Unit 1 trộn lớp 7.
2. Chọn **Play 1v1 → Create room → Copy invite link**. Gửi riêng liên kết vừa sao chép. Người nhận bấm **Join room**. Khách chỉ được vào phòng được mời. Hai thành viên cũng có thể mở dấu trang riêng và nhập mã phòng 6 số.
3. Máy chủ lấy phần giao của hai bộ từ, chấm điểm và đồng bộ hai màn hình. Mỗi người có 3 tim. Khi đủ từ, mỗi lượt có 14 câu điền chữ, 3 Anh–Việt và 3 Việt–Anh. Cùng chọn **Rematch** để chơi lại trong phòng. Thành viên có thể chọn **New room** để mời người khác. Xu chỉ minh họa.
4. Khi tải lại cùng thẻ, chọn **Resume room** để tiếp tục nếu phiên còn hiệu lực và trình duyệt cho phép lưu phiên. Chủ động thoát giữa trận sẽ hủy trận. Nếu mất liên lạc khoảng 3 phút, người còn lại có thể tạo phòng khác. Phòng được dọn sau 30 phút kể từ thao tác tạo, vào, trả lời hoặc đề nghị chơi lại gần nhất. Việc mở trang chờ không gia hạn phòng.

Tệp công khai nằm trong danh sách cho phép của `online.cjs`. Cloudflare Worker chỉ nhận yêu cầu trò chơi và kiểm tra trạng thái. Mỗi phòng dùng một Durable Object có bộ nhớ SQLite và lịch tự dọn. Dữ liệu truyền gồm ID từ, đáp án, mã phòng và mã phiên. Ứng dụng lưu tạm bộ đề, điểm, từ sai và mã phiên để phục hồi trận. Không lưu nội dung người chơi gõ vào ô trả lời. ChyBuddy, tài khoản, ví và lịch sử học vẫn nằm ngoài dịch vụ này.

### Vận hành riêng dịch vụ Meteor

Từ thư mục repo, chạy `node --test` với Node 22 trở lên. Dùng Wrangler 4 đã đăng nhập đúng tài khoản. Chỉ chạy các lệnh triển khai trong thư mục `cloud` trên nhánh làm việc. Cấu hình không liên kết quy trình xuất bản tự động của Git.

- Chạy `node build.cjs` và `wrangler deploy --dry-run` để kiểm tra bản đóng gói. Để thử cục bộ, đặt `METEOR_KEYS` thử nghiệm trong `cloud/.dev.vars`, chạy `wrangler dev --local` và mở đường dẫn do Wrangler in ra kèm `/#key=<khóa-thử>`. Không dùng khóa thật cho bản local.
- Mỗi khóa thành viên là 32 byte ngẫu nhiên mã hóa base64url. Ghép các khóa bằng dấu phẩy thành một chuỗi trong secret `METEOR_KEYS`. Lần đầu có thể dùng `wrangler deploy --strict --secrets-file <đường-dẫn-JSON-ngoài-repo>` với một trường duy nhất là `METEOR_KEYS`. Cập nhật mã bằng `wrangler deploy --strict`. Khi thay khóa, dùng `wrangler secret put METEOR_KEYS`, nhập lại các khóa còn hiệu lực cùng khóa thay thế và cấp lại dấu trang tương ứng.
- Kiểm tra `GET /health`, sau đó dùng hai phiên độc lập để tạo phòng, tham gia, trả lời, thử tải lại và chơi lại. Kiểm tra hạn mức tại [Workers](https://developers.cloudflare.com/workers/platform/limits/) và [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## Meteor 1v1 qua đường hầm tạm thời

Chỉ mở cổng riêng của Meteor qua HTTPS. Không chuyển tiếp cổng 8769, Ollama hoặc thư mục dự án. Máy chủ giữ trạng thái phòng trong RAM, dùng chung một tiến trình cho hai người. Máy chủ và đường hầm cần chạy suốt lúc chơi.

1. Mở cửa sổ lệnh trong repo. Dùng Cloudflare Quick Tunnel đã cài bằng lệnh `cloudflared tunnel --url http://127.0.0.1:8771`. Sao chép địa chỉ HTTPS vừa nhận, bỏ dấu / cuối.
2. Trong cửa sổ PowerShell khác, đặt `$env:METEOR_ORIGIN='https://TEN-MOI.trycloudflare.com'` bằng địa chỉ đó và chạy `node online.cjs`. Mở đường dẫn riêng có #key in ra trên máy. Mỗi lần khởi động lại có khóa mới.
3. Mỗi bên chọn phạm vi học. Mặc định là Global Success lớp 8 Unit 1 trộn lớp 7. Chọn Play 1v1 → Create room → Copy invite link. Gửi riêng link vừa sao chép cho đối thủ. Người nhận chọn Join room trên trang mời. Nếu chỉ chia sẻ link không có mã phòng, người nhận bấm Play 1v1 rồi nhập mã 6 số.
4. Khi kết thúc, chọn New room để tạo phòng mới. Dùng Ctrl+C tại cả hai cửa sổ để ngừng chia sẻ. Đường dẫn cũ sẽ hết hiệu lực.

Giữ riêng toàn bộ link. Người giữ khóa của đường hầm có thể tạo và vào phòng trên cùng máy chủ. Chỉ dùng dữ liệu luyện tập, không nhập thông tin cá nhân. Danh sách ID từ, đáp án, mã phiên và điểm đi qua Cloudflare tới máy chủ. Không có tài khoản, ví, hội thoại hoặc lưu lịch sử trận trên máy chủ. Máy chủ chấm đáp án và không trả đáp án trước lượt trả lời. Đây là chế độ luyện tập, người chơi vẫn có thể tra từ từ kho công khai. Khi mất kết nối ngắn ứng dụng thử gửi lại với cùng mã lượt để tránh tính điểm hai lần. Có thể tải lại cùng thẻ và chọn Resume room trước khi phòng hết hạn.

Tài liệu [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).
