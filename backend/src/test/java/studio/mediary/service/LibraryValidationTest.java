package studio.mediary.service;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

class LibraryValidationTest {
    private final ObjectNode doc = new ObjectMapper().createObjectNode();

    LibraryValidationTest() {
        for (String key : List.of("groups", "clips", "comments", "posts", "visits",
                "likes", "dislikes", "saved", "follows", "interests", "folderList")) {
            doc.putArray(key);
        }
        doc.putObject("brand");
    }

    @Test
    void streamDetailsAreOptionalAndCanReachTheFieldLimits() {
        LibraryValidation.validate(doc);
        doc.putObject("stream").put("title", "я".repeat(100)).put("category", "а".repeat(50));
        LibraryValidation.validate(doc);
    }

    @Test
    void streamNeedsBothTextFieldsWithinLimits() {
        var stream = doc.putObject("stream").put("title", "Сады мира");
        assertInvalid();
        stream.put("category", "   ");
        assertInvalid();
        stream.put("category", "а".repeat(51));
        assertInvalid();
        stream.put("category", "Природа").put("title", "я".repeat(101));
        assertInvalid();
        stream.put("title", 42);
        assertInvalid();
    }

    private void assertInvalid() {
        var error = assertThrows(ResponseStatusException.class, () -> LibraryValidation.validate(doc));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }
}
