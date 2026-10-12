package com.netevo.spring;

import org.hibernate.annotations.Changelog;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@Component
//@RestController
public class Auth {
    @GetMapping("/")
        public String Greeting(){
            return "";
        }

}
