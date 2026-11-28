package com.medichannel.controller;

import com.medichannel.entity.NoticeEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.repository.NoticeRepository;
import com.medichannel.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notices")
public class NoticeController {

    private final NoticeRepository noticeRepository;
    private final UserRepository userRepository;

    public NoticeController(NoticeRepository noticeRepository, UserRepository userRepository) {
        this.noticeRepository = noticeRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<NoticeEntity>> getActiveNotices() {
        return ResponseEntity.ok(noticeRepository.findByActiveTrueOrderByCreatedAtDesc());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<NoticeEntity> createNotice(Authentication auth, @RequestBody Map<String, String> body) {
        Long userId = Long.parseLong(auth.getName());
        UserEntity publisher = userRepository.findById(userId).orElseThrow();

        NoticeEntity notice = new NoticeEntity();
        notice.setTitle(body.get("title"));
        notice.setContent(body.get("content"));
        notice.setPublishedBy(publisher);
        notice.setActive(true);

        return new ResponseEntity<>(noticeRepository.save(notice), HttpStatus.CREATED);
    }
}

