package com.netevo.spring.task.repository;

import com.netevo.spring.task.entity.Task;
import com.netevo.spring.task.enums.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<Task, UUID> {
    List<Task> findByProjectId(UUID projectId);
    List<Task> findByProjectIdAndStatus(UUID projectId, TaskStatus status);
    List<Task> findByProjectIdAndAssignedTo(UUID projectId, UUID assignedTo);
    List<Task> findByProjectIdAndStatusAndAssignedTo(UUID projectId, TaskStatus status, UUID assignedTo);
    Optional<Task> findByIdAndProjectId(UUID id, UUID projectId);
    void deleteByProjectId(UUID projectId);
}
