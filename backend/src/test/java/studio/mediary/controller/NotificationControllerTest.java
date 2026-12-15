package studio.mediary.controller;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class NotificationControllerTest {
    @Test void acceptsBrowserProviders() {
        assertTrue(NotificationController.validEndpoint("https://fcm.googleapis.com/fcm/send/Test:-_1"));
        assertTrue(NotificationController.validEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"));
        assertTrue(NotificationController.validEndpoint("https://web.push.apple.com/abc"));
        assertTrue(NotificationController.validEndpoint("https://wns2-test.notify.windows.com/w/?token=123%3D"));
    }

    @Test void rejectsUnrelatedEndpoints() {
        assertFalse(NotificationController.validEndpoint("https://example.org/push"));
        assertFalse(NotificationController.validEndpoint("https://fcm.googleapis.com.example.org/push"));
        assertFalse(NotificationController.validEndpoint("http://web.push.apple.com/abc"));
        assertFalse(NotificationController.validEndpoint("https://fcm.googleapis.com/" + "a".repeat(2048)));
    }
}
