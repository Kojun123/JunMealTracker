package com.example.mealTracker.service;


import com.example.mealTracker.domain.MealTrackerUser;
import com.example.mealTracker.dto.MeResponse;
import com.example.mealTracker.dto.MealTrackerUserResponse;
import com.example.mealTracker.dto.SignupRequest;
import com.example.mealTracker.dto.UpdateTargetsResponse;
import com.example.mealTracker.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    public MealTrackerUserResponse getUser(String email) {
        MealTrackerUser user = userMapper.findByEmail(email);

        if (user == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);

        return new MealTrackerUserResponse(user);
    }

    public MeResponse updateTargets(String userId, UpdateTargetsResponse vo) {
        int cal = vo.targetCalories() == null ? 0 : vo.targetCalories();
        int prot = vo.targetProtein() == null ? 0 : vo.targetProtein();

        if (cal <= 0 || prot <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "목표값은 1 이상이어야 합니다.");
        }
        int updated = userMapper.updateTargets(userId, cal, prot);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "user not found");
        }

        MealTrackerUser user = userMapper.findByEmail(userId);

        return new MeResponse(user.getEmail(), user.getTargetCalories(), user.getTargetProtein());
    }

    public void sign(SignupRequest vo) {
        String email = vo.email();
        String password = vo.password();

        if (email.isBlank() || password.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST ,"id 혹은 pw가 비어있습니다.");

        MealTrackerUser user = new MealTrackerUser();
        user.setEmail(vo.email());
        user.setPassword(passwordEncoder.encode(vo.password()));

        try {
            userMapper.insert(user);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT ,"이미 가입된 이메일 입니다.");
        }



    }
}
