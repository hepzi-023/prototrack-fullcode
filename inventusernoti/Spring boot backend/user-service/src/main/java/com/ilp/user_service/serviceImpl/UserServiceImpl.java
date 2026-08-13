package com.ilp.user_service.serviceImpl;

import com.ilp.user_service.entity.BatchEntity;
import com.ilp.user_service.entity.RoleEntity;
import com.ilp.user_service.entity.UserEntity;
import com.ilp.user_service.repository.BatchRepository;
import com.ilp.user_service.repository.RoleRepository;
import com.ilp.user_service.repository.UserRepository;
import com.ilp.user_service.service.UserService;
import com.ilp.user_service.exception.UserNotFoundException;

import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Service
public class UserServiceImpl implements UserService {

	private final UserRepository userRepository;

	@Autowired
	private RoleRepository roleRepository;

	@Autowired
	private BatchRepository batchRepository;

	public UserServiceImpl(UserRepository userRepository) {
		this.userRepository = userRepository;
	}

	@Override
	public UserEntity createUser(UserEntity user) {
		return userRepository.save(user);
	}

	@Override
	public UserEntity getUserById(Integer userId) {

		UserEntity user = userRepository.findById(userId).orElse(null);

		if (user == null || !"ACTIVE".equals(user.getStatus())) {

			throw new UserNotFoundException("User not found with ID: " + userId);
		}

		return user;
	}

	@Override
	public UserEntity updateUser(Integer userId, UserEntity user) {

		UserEntity existingUser = userRepository.findById(userId).orElse(null);

		if (existingUser == null || !"ACTIVE".equals(existingUser.getStatus())) {

			throw new UserNotFoundException("User not found with ID: " + userId);
		}

		if (existingUser != null) {

			existingUser.setRole(user.getRole());
			existingUser.setBatch(user.getBatch());
			existingUser.setName(user.getName());
			existingUser.setPhone(user.getPhone());
			existingUser.setEmail(user.getEmail());
			existingUser.setGender(user.getGender());
			existingUser.setYear(user.getYear());
			//existingUser.setPasswordHash(user.getPasswordHash());
			existingUser.setProfileImage(user.getProfileImage());
			existingUser.setStatus(user.getStatus());
			existingUser.setUpdatedAt(user.getUpdatedAt());
			existingUser.setLastLogin(user.getLastLogin());

			return userRepository.save(existingUser);
		}

		return null;
	}

	@Override
	public void softDeleteUser(Integer userId) {

		UserEntity user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException("User not found"));

		user.setStatus("INACTIVE");

		userRepository.save(user);
	}

	@Override
	public List<UserEntity> getAllUsers() {

		return userRepository.findByStatus("ACTIVE");
	}

	@Override
	public void deleteUser(Integer userId) {

		UserEntity user = userRepository.findById(userId).orElse(null);

		if (user == null) {
			throw new UserNotFoundException("User not found with ID: " + userId);
		}

		userRepository.delete(user);
	}

	@Override
	public String uploadUsers(MultipartFile file) {

		int uploadedCount = 0;

		try {

			Workbook workbook = new XSSFWorkbook(file.getInputStream());
			Sheet sheet = workbook.getSheetAt(0);

			for (int i = 1; i <= sheet.getLastRowNum(); i++) {

				Row row = sheet.getRow(i);

				if (row == null) {
					continue;
				}

				String roleName = row.getCell(0).getStringCellValue();
				String batchName = row.getCell(1).getStringCellValue();
				String name = row.getCell(2).getStringCellValue();
				String phone = row.getCell(3).getStringCellValue();
				String email = row.getCell(4).getStringCellValue();
				String gender = row.getCell(5).getStringCellValue();
				Integer year = (int) row.getCell(6).getNumericCellValue();
				String password = row.getCell(7).getStringCellValue();

				if (userRepository.existsByEmail(email) || userRepository.existsByPhone(phone)) {
					continue;
				}

				RoleEntity role = roleRepository.findByRoleName(roleName).orElse(null);

				BatchEntity batch = batchRepository.findByBatchName(batchName).orElse(null);

				if (role == null || batch == null) {
					continue;
				}

				UserEntity user = new UserEntity();

				user.setRole(role);
				user.setBatch(batch);
				user.setName(name);
				user.setPhone(phone);
				user.setEmail(email);
				user.setGender(gender);
				user.setYear(year);
				user.setPasswordHash(password);
				user.setStatus("ACTIVE");

				userRepository.save(user);

				uploadedCount++;
			}

			workbook.close();

			return uploadedCount + " users uploaded successfully";

		} catch (Exception e) {
			e.printStackTrace();
			return "Failed to upload users";
		}
	}
}