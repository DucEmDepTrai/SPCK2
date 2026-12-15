# Giải thích các trang và hàm chính

Tài liệu này mô tả luồng hoạt động và các hàm quan trọng của StudentAI. Các liên kết trỏ tới file và dòng code tương ứng để bạn tiện đối chiếu. Comment trong source tập trung giải thích logic đáng chú ý, không lặp lại ý nghĩa hiển nhiên của từng dòng.

## 1. Luồng khởi động và đăng nhập

- [`main.jsx`](src/main.jsx#L7) tạo React root và render component `App`.
- [`App`](src/App.jsx#L54) theo dõi trạng thái Firebase Auth, hiển thị landing page/đăng nhập hoặc nội dung sau đăng nhập.
- `openLogin` trong [`App.jsx`](src/App.jsx#L62) mở form đăng nhập và nhớ trang người dùng muốn vào sau khi đăng nhập.
- `AuthenticatedApp` trong [`App.jsx`](src/App.jsx#L13) tải thống kê Dashboard và chọn giữa Dashboard, Thư viện hoặc Workspace.
- [`firebase.js`](src/firebase.js#L15) khởi tạo Firebase từ biến môi trường; `loginWithGoogle`, `loginWithEmail`, `registerWithEmail`, `logout` lần lượt xử lý xác thực ở [`firebase.js`](src/firebase.js#L70), [`firebase.js`](src/firebase.js#L73), [`firebase.js`](src/firebase.js#L76) và [`firebase.js`](src/firebase.js#L83).
- `toVietnamese` và `run` trong [`firebase.js`](src/firebase.js#L42) và [`firebase.js`](src/firebase.js#L61) đổi lỗi Firebase thành thông báo tiếng Việt.

## 2. Các trang giao diện

### Landing page và đăng nhập

- [`Header`](src/components/WelcomePage/header.jsx#L13) hiển thị menu điều hướng; callback `onFeature` chuyển trang mà không tải lại ứng dụng.
- [`Welcome`](src/components/WelcomePage/welcome.jsx#L9) hiển thị giới thiệu và các lối tắt chức năng.
- [`Login`](src/components/WelcomePage/login.jsx#L4) quản lý form đăng nhập/đăng ký, kiểm tra dữ liệu cơ bản rồi gọi callback từ `App`.
- `handleSubmit` trong [`login.jsx`](src/components/WelcomePage/login.jsx#L25) gửi thông tin form và hiển thị trạng thái chờ/lỗi.
- `handleGoogle` trong [`login.jsx`](src/components/WelcomePage/login.jsx#L49) gọi luồng đăng nhập Google.

### Dashboard

- [`Dashboard`](src/components/Dashboard/dashboard.jsx#L70) hiển thị thống kê, hoạt động gần đây, mục tiêu và các lối tắt.
- Lộ trình Dashboard lấy các mục `## Phần n:` từ bản tóm tắt gần nhất; `setLearningPathStepCompleted` lưu trạng thái từng phần theo UID trong Firestore.
- `greeting` trong [`dashboard.jsx`](src/components/Dashboard/dashboard.jsx#L57) tạo lời chào theo giờ; `initials` trong [`dashboard.jsx`](src/components/Dashboard/dashboard.jsx#L66) tạo chữ viết tắt tên người dùng.
- `go` trong [`dashboard.jsx`](src/components/Dashboard/dashboard.jsx#L84) chuyển thao tác click thành điều hướng nội bộ.
- Dữ liệu hiển thị được tổng hợp ở `makeDashboardData` trong [`db.js`](src/db.js#L68), không tính trực tiếp trong component.

### Phòng học trực tiếp

- [`StudyRoom`](src/components/StudyRoom.jsx) hỗ trợ phòng tối đa hai tài khoản, đồng hồ Pomodoro đồng bộ qua Firestore và điều khiển timer chỉ dành cho người tạo phòng.
- `createStudyRoom`, `joinStudyRoom` và `subscribeStudyRoom` trong [`db.js`](src/db.js) tạo phòng, cho người thứ hai tham gia bằng liên kết ngẫu nhiên và nhận cập nhật realtime.
- Camera/micro mặc định tắt; chỉ gọi `getUserMedia` sau khi người dùng bấm bật. WebRTC dùng STUN để kết nối trực tiếp; mạng trường học/tường lửa có thể cần TURN server để kết nối ổn định hơn.
- Trước khi dùng phòng trên Firebase, cần publish các rule `studyRooms` mới trong [`firestore.rules`](firestore.rules). Rule phòng cho phép người đã đăng nhập mở liên kết, nhưng chỉ thành viên phòng mới đọc/ghi media signaling; mỗi phòng giới hạn hai thành viên.

### Workspace học tập: Chat, Tóm tắt, Flashcard và Quiz

- [`StudyWorkspace`](src/components/StudyWorkspace.jsx#L58) là màn hình dùng chung cho bốn chức năng; prop `page` quyết định giao diện và hành động.
- `addDocuments` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L165) kiểm tra giới hạn tệp, trích xuất văn bản và lưu tài liệu vào bản nháp.
- `SummaryContent` trong [`SummaryContent.jsx`](src/components/SummaryContent.jsx) trình bày ghi chú mới theo Cornell: gợi ý/câu hỏi ở cột trái, ghi chép ở cột phải và tóm tắt cuối; ghi chú cũ dạng Markdown vẫn hiển thị được.
- `removeDocument` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L236) gỡ tài liệu khỏi phiên học và cập nhật bản nháp.
- `submitStudyAction` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L327) gọi AI để tóm tắt, tạo flashcard hoặc tạo quiz; các kết quả cần lưu sẽ được ghi vào Firestore.
- `sendMessage` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L395) gửi câu hỏi chat, nhận câu trả lời streaming và lưu lịch sử.
- `nextQuizQuestion` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L450) chuyển câu hỏi; ở câu cuối thì lưu kết quả và đánh dấu quiz hoàn tất.
- [`Quiz`](src/components/Study/Quiz.jsx#L4) là wrapper mỏng, mở `StudyWorkspace` ở chế độ quiz thay vì tạo luồng quiz riêng.

#### Dán ảnh vào AI Chat

1. Mở AI Chat, bấm vào ô nhập câu hỏi rồi nhấn **Ctrl+V** sau khi đã copy ảnh. Có thể bấm **+ Chọn ảnh** để chọn ảnh từ máy.
2. Ảnh hiện ở phần xem trước; bấm **×** trên ảnh nếu muốn gỡ. Có thể gửi ảnh kèm câu hỏi hoặc chỉ gửi ảnh; trường hợp chỉ có ảnh, ứng dụng tự yêu cầu AI mô tả và phân tích ảnh.
3. Hỗ trợ JPG/JPEG, PNG và WebP; tối đa 4 ảnh mỗi tin nhắn, 5 MB mỗi ảnh và 10 MB tổng. Giới hạn này giúp tránh yêu cầu gửi lên Gemini quá lớn.

- `readImageAsDataUrl` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L46) đọc file thành Data URL để hiển thị preview và tách dữ liệu base64.
- `addChatImages` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L254) kiểm tra định dạng/dung lượng, rồi giữ tên ảnh, preview và `inlineData` trong state của trang.
- `pasteChatImages` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L312) tìm ảnh trong clipboard khi người dùng dán vào ô chat; `removeChatImage` trong [`StudyWorkspace.jsx`](src/components/StudyWorkspace.jsx#L323) gỡ ảnh khỏi danh sách chờ.
- `sendMessage` gửi ảnh dưới dạng `inlineData` cùng tài liệu văn bản tới `tutorChat`. [`retrieveRelevantEvidence`](src/knowledge.js#L110) giữ lại nguồn không có text; [`generateText`](src/gemini.js#L253) chuyển `inlineData` thành phần ảnh trong yêu cầu Gemini.
- Ảnh được gửi tới Gemini để phân tích. Dữ liệu ảnh chỉ nằm trong state tạm của trang, không được lưu vào IndexedDB hay Firestore; lịch sử chỉ ghi câu hỏi và tên ảnh. Nếu đổi trang hoặc tải lại trước khi gửi, ảnh chờ sẽ mất. Nếu gửi thất bại, ảnh vẫn còn để thử lại.

### Thư viện

- [`StudyLibrary`](src/components/StudyLibrary.jsx) đăng ký lắng nghe flashcard, ghi chú và quiz đã lưu; hỗ trợ lọc, tìm kiếm, xem đáp án và giải thích quiz.
- `groupFlashcards` trong [`StudyLibrary.jsx`](src/components/StudyLibrary.jsx#L14) lọc thẻ theo từ khóa rồi gom theo bộ thẻ.
- `toggleAnswer` trong [`StudyLibrary.jsx`](src/components/StudyLibrary.jsx#L93) bật/tắt đáp án của từng flashcard.

## 3. AI, tài liệu và tìm kiếm ngữ cảnh

- `generateText` trong [`gemini.js`](src/gemini.js#L261) là lớp gọi Gemini chung: ghép prompt/tài liệu, áp timeout, thử lại lỗi 503 và đọc phản hồi thường hoặc streaming.
- `readStream` trong [`gemini.js`](src/gemini.js#L177) đọc từng phần phản hồi để chat hiển thị dần.
- `tutorChat` trong [`gemini.js`](src/gemini.js#L415) chọn ngữ cảnh liên quan, gửi lịch sử chat gần nhất và kiểm tra trích dẫn nguồn.
- `summarizeDocument` trong [`gemini.js`](src/gemini.js#L442) chuẩn bị nguồn, tổng hợp thành ghi chú và kiểm tra trích dẫn.
- `createFlashcards` và `createQuiz` trong [`gemini.js`](src/gemini.js#L512) và [`gemini.js`](src/gemini.js#L584) yêu cầu JSON từ AI rồi kiểm tra cấu trúc đầu ra. Flashcard được đối chiếu thêm với nguồn trước khi lưu.
- `prepareStudyEvidence` trong [`gemini.js`](src/gemini.js#L114) chọn cách đưa tài liệu vào model: gửi trực tiếp, chọn đoạn bao phủ hoặc tóm tắt theo lô.
- `retrieveRelevantEvidence` trong [`knowledge.js`](src/knowledge.js#L110) chọn các đoạn sát câu hỏi cho chat; `retrieveCoverageEvidence` trong [`knowledge.js`](src/knowledge.js#L135) ưu tiên bao phủ nhiều tài liệu.
- `splitSourcesIntoBatches` trong [`knowledge.js`](src/knowledge.js#L165) chia nguồn theo giới hạn để xử lý tài liệu lớn; `mapWithConcurrency` trong [`knowledge.js`](src/knowledge.js#L195) chạy số tác vụ song song có giới hạn.
- [`extractStudyDocument`](src/documents.js#L81) đọc PDF, DOCX, PPTX hoặc TXT và trả văn bản theo cùng một cấu trúc.
- Mỗi tệp học tối đa 25 MB, tổng tệp tối đa 50 MB; văn bản trích xuất tối đa 300.000 ký tự/tệp và 2 triệu ký tự/phiên. PDF/PPTX hiện chỉ trích xuất văn bản, chưa nhận diện ảnh nhúng.
- `extractStudyPathSections` trong [`studyPath.js`](src/studyPath.js) lấy các phần học từ bản tóm tắt gần nhất; Dashboard lưu tiến độ từng phần ở `users/{uid}/settings/study`.
- `loadStudyDraft` và `saveStudyDraft` trong [`documents.js`](src/documents.js#L143) và [`documents.js`](src/documents.js#L163) đọc/ghi bản nháp cục bộ trong IndexedDB.

### Chạy AI miễn phí và xử lý quota

- Chat mặc định dùng `gemini-3.8-flash` để giảm độ trễ; có thể đổi bằng `VITE_GEMINI_MODEL`. Tóm tắt, flashcard và quiz cũng ưu tiên `gemini-3.8-flash`, rồi thử `gemini-3.6-flash` nếu gặp quota/quá tải; không phụ thuộc `VITE_GEMINI_SUMMARY_MODEL`.
- Với tài liệu dài, các lô trích xuất và bước tạo kết quả cuối đều dùng Flash cho cả tóm tắt, flashcard và quiz.
- `thinkingConfigFor` trong [`gemini.js`](src/gemini.js#L27) ánh xạ mức suy luận theo model; Gemini 3.8 Flash không hỗ trợ `minimal`, nên mức này được đổi thành `low`.
- Tóm tắt, quiz, flashcard và xử lý từng lô dùng mức suy luận thấp để dành thêm ngân sách cho kết quả. Nguồn trên 72.000 ký tự hoặc ảnh được đính kèm trực tiếp sẽ chạy thêm lượt rà soát; ảnh nằm bên trong PPTX hiện chưa được trích xuất/OCR. Với nguồn nhỏ, ứng dụng kiểm tra trích dẫn và cấu trúc sau khi tạo. Nếu lô tóm tắt bị cắt, ứng dụng chia lô đó nhỏ hơn; nếu quiz/flashcard vẫn chạm giới hạn, ứng dụng thử model dự phòng rồi giảm số câu/thẻ và thử lại trước khi báo lỗi.
- `SUMMARY_MAP_CONCURRENCY` trong [`gemini.js`](src/gemini.js#L24) đặt việc tóm tắt từng lô chạy lần lượt thay vì gửi nhiều yêu cầu cùng lúc; chậm hơn nhưng giảm các đợt gọi dồn. Mỗi lô có ngân sách đầu ra lớn hơn để giữ lại nhiều chi tiết tài liệu hơn.
- Nếu model chính gặp quota (429), model không tồn tại (404), quá tải (503), hết thời gian hoặc phản hồi rỗng/bị cắt, ứng dụng thử `gemini-3.6-flash` làm phương án dự phòng. Fallback chỉ giúp khi model khác còn quota; nếu hết quota toàn dự án thì cần chờ quota được làm mới, nâng gói hoặc cấu hình nhà cung cấp/local model khác. Xem [rate limits của Gemini](https://aistudio.google.com/docs/rate-limits).
- Mỗi lượt gọi của tóm tắt/flashcard/quiz chờ tối đa 90 giây trước khi fallback. Tài liệu dài có thể cần nhiều lượt tuần tự nên tổng thời gian vẫn có thể vượt 90 giây.
- Đổi `.env` trên máy không tự đổi cấu hình Vercel. Có thể đặt `VITE_GEMINI_MODEL=gemini-3.8-flash` trong Environment Variables trên Vercel rồi redeploy. Không đưa API key trong `.env` lên GitHub.

## 4. Lưu trữ và quyền truy cập

- `subscribeDashboard` trong [`db.js`](src/db.js#L43) đăng ký lắng nghe các bộ sưu tập Firestore rồi gửi dữ liệu tổng hợp cho Dashboard.
- `saveStudyItem`/`saveStudyItems` trong [`db.js`](src/db.js#L134) và [`db.js`](src/db.js#L145) lưu kết quả học cùng hoạt động tương ứng.
- `loadCloudStudyDraft`/`saveCloudStudyDraft` trong [`db.js`](src/db.js#L242) và [`db.js`](src/db.js#L270) đồng bộ văn bản trích xuất và bản nháp theo tài khoản Firestore; nội dung được chia nhỏ để đáp ứng giới hạn kích thước mỗi tài liệu. Tệp gốc không được tải lên.
- Bản nháp giữ bản sao cục bộ và đồng bộ cloud sau khi người dùng ngừng nhập; Firestore dùng hạn mức miễn phí của Firebase, không cần cấu hình Firebase Storage. Không đưa `.env` lên GitHub.
- Quiz được lưu kèm câu hỏi, lựa chọn, đáp án và giải thích ngay khi tạo; khi hoàn thành, `updateQuizResult` trong [`db.js`](src/db.js#L158) cập nhật điểm trên cùng bản ghi. Nếu lần lưu ban đầu lỗi, ứng dụng vẫn giữ quiz để làm và thử lưu cả nội dung lẫn điểm khi hoàn thành.
- Bản tóm tắt, flashcard và quiz được hiển thị ngay sau khi tạo; nếu Firestore không lưu được, ứng dụng vẫn giữ kết quả và báo lỗi lưu riêng.
- Điểm trung bình trên Dashboard chỉ tính quiz có điểm và tổng số câu hợp lệ, không tính bộ quiz chưa hoàn thành.
- `saveChatExchange` trong [`db.js`](src/db.js#L176) lưu câu hỏi, câu trả lời và hoạt động chat.
- `subscribeFlashcards`, `subscribeRecentSummaries`, `subscribeRecentQuizzes` và `subscribeChatHistory` trong [`db.js`](src/db.js#L189), [`db.js`](src/db.js#L197), [`db.js`](src/db.js#L205) và [`db.js`](src/db.js#L213) cung cấp dữ liệu realtime cho các trang.
- `recordStudyMinute` trong [`db.js`](src/db.js#L226) tăng số phút học của ngày hiện tại.
- [`firestore.rules`](firestore.rules#L1) giới hạn dữ liệu học tập theo UID; riêng `studyRooms` dùng rule thành viên phòng để đồng bộ timer và WebRTC signaling giữa hai tài khoản.

## 5. Cấu hình và ghi chú

- [`package.json`](package.json#L1) khai báo lệnh chạy (`npm run dev`), build (`npm run build`), lint và kiểm thử (`npm test`).
- `App.css` và `index.css` hiện đang rỗng; một số component khai báo CSS trong chính file JSX.
- Các biến cấu hình có tiền tố `VITE_` được đưa vào mã frontend khi build. Không đặt bí mật server-side trong các biến này; file `.env` không nên đưa lên GitHub.
