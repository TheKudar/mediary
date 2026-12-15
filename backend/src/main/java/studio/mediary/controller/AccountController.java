package studio.mediary.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.util.WebUtils;
import org.springframework.jdbc.core.JdbcTemplate;

import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

import studio.mediary.dto.Credentials;
import studio.mediary.dto.Registration;
import studio.mediary.service.AccountService;
import studio.mediary.service.LibraryQueryService;

@org.springframework.context.annotation.Profile({"default", "users"})
@RestController
public class AccountController {
    private final AccountService accounts;
    private final LibraryQueryService library;
    private final JdbcTemplate db;

    AccountController(AccountService accounts, LibraryQueryService library, JdbcTemplate db) {
        this.db = db;
        this.accounts = accounts;
        this.library = library;
    }

    @PostMapping("/api/auth/register")
    Map<String, Object> register(
            @RequestBody Registration registration, HttpServletRequest request) {
        return startSession(request, accounts.register(registration));
    }

    @PostMapping("/api/auth/login")
    Map<String, Object> login(@RequestBody Credentials credentials, HttpServletRequest request) {
        return startSession(request, accounts.authenticate(credentials));
    }

    private Map<String, Object> startSession(HttpServletRequest request, UUID memberId) {
        HttpSession session = request.getSession();
        clearDevice(session, request);
        request.changeSessionId();
        session.setAttribute("user", memberId);
        return library.state(session);
    }

    @PostMapping("/api/logout")
    void logout(HttpSession session, HttpServletRequest request) {
        clearDevice(session, request);
        session.invalidate();
    }

    private void clearDevice(HttpSession session, HttpServletRequest request) {
        // A browser can change accounts after its previous login has already expired.
        var device = WebUtils.getCookie(request, "MEDIARY_PUSH");
        db.update("delete from push_device where session_hash=md5(?) or id::text=?",
                session.getId(), device == null ? "" : device.getValue());
    }
}
