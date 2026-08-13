package com.ilp.user_service.service;

import com.ilp.user_service.entity.UserEntity;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface UserService {

    UserEntity createUser(UserEntity user);

    UserEntity getUserById(Integer userId);

    List<UserEntity> getAllUsers();

    UserEntity updateUser(Integer userId, UserEntity user);

    void deleteUser(Integer userId);

    String uploadUsers(MultipartFile file);
    void softDeleteUser(Integer userId);
    

}