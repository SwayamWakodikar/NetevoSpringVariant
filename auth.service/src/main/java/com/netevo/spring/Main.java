package com.netevo.spring;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.security.core.SpringSecurityCoreVersion;

import javax.swing.*;

@SpringBootApplication
public class Main{
    public static void main(String args[]){
        SpringApplication.run(SpringSecurityCoreVersion.class);
    }
}