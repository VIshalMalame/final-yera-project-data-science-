import express from 'express';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

const sanitizeQuestionsForStudent = (questions = []) => {
  if (!Array.isArray(questions)) return [];
  return questions.map(({ correctIndex, ...rest }) => rest);
};

const createQuestionId = () =>
  `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

const normalizeQuestions = (questions = []) => {
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('At least one question is required');
  }

  return questions.map((question, index) => {
    if (!question || !question.question || !question.question.toString().trim()) {
      throw new Error(`Question ${index + 1} is missing text`);
    }

    if (!Array.isArray(question.options) || question.options.length < 2) {
      throw new Error(`Question ${index + 1} must include at least two options`);
    }

    const cleanedOptions = question.options
      .map((opt) => (opt ?? '').toString().trim())
      .filter(Boolean);

    if (cleanedOptions.length < 2) {
      throw new Error(`Question ${index + 1} must include two non-empty options`);
    }

    const correctIndex = Number.isInteger(question.correctIndex)
      ? question.correctIndex
      : 0;

    if (correctIndex < 0 || correctIndex >= cleanedOptions.length) {
      throw new Error(`Question ${index + 1} has an invalid correct option index`);
    }

    const marks = Number(question.marks);

    return {
      id: question.id || createQuestionId(),
      question: question.question.toString().trim(),
      options: cleanedOptions,
      correctIndex,
      marks: Number.isFinite(marks) && marks > 0 ? marks : 1,
    };
  });
};

router.get('/', authenticateToken, async (req, res) => {
  try {
    const { role, id } = req.user;

    let query = supabaseAdmin
      .from('tests')
      .select('*')
      .order('created_at', { ascending: false });

    if (role === 'faculty') {
      query = query.eq('created_by', id);
    }

    const { data: tests, error } = await query;

    if (error) {
      console.error('Tests fetch error:', error);
      return res.status(500).json({ error: 'Failed to fetch tests' });
    }

    if (!tests || tests.length === 0) {
      return res.json({ success: true, tests: [] });
    }

    if (role === 'faculty') {
      const testIds = tests.map((test) => test.id);
      const { data: attempts, error: attemptsError } = await supabaseAdmin
        .from('test_attempts')
        .select('test_id')
        .in('test_id', testIds);

      if (attemptsError) {
        console.error('Attempt count fetch error:', attemptsError);
        return res.status(500).json({ error: 'Failed to fetch attempts' });
      }

      const attemptCountMap =
        attempts?.reduce((acc, attempt) => {
          acc[attempt.test_id] = (acc[attempt.test_id] || 0) + 1;
          return acc;
        }, {}) || {};

      return res.json({
        success: true,
        tests: tests.map((test) => ({
          ...test,
          attempt_count: attemptCountMap[test.id] || 0,
        })),
      });
    }

    if (role === 'student') {
      const { data: myAttempts, error: myAttemptsError } = await supabaseAdmin
        .from('test_attempts')
        .select('test_id, score, total_marks, percentage, submitted_at')
        .eq('student_id', id);

      if (myAttemptsError) {
        console.error('Student attempts fetch error:', myAttemptsError);
        return res.status(500).json({ error: 'Failed to fetch attempts' });
      }

      const attemptMap = new Map();
      myAttempts?.forEach((attempt) => {
        attemptMap.set(attempt.test_id, attempt);
      });

      return res.json({
        success: true,
        tests: tests.map((test) => ({
          ...test,
          questions: sanitizeQuestionsForStudent(test.questions),
          my_attempt: attemptMap.get(test.id) || null,
        })),
      });
    }

    return res.json({ success: true, tests });
  } catch (error) {
    console.error('Tests fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch tests' });
  }
});

router.post(
  '/',
  authenticateToken,
  requireRole(['faculty']),
  [body('title').notEmpty().withMessage('Title is required')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const {
        title,
        description,
        instructions,
        department,
        durationMinutes,
        startAt,
        endAt,
        questions,
        formLink,
        resultLink,
      } = req.body;

      const hasExternalForm = Boolean(formLink && formLink.toString().trim());
      let formattedQuestions = [];

      if (!hasExternalForm) {
        if (!Array.isArray(questions) || questions.length === 0) {
          return res.status(400).json({ error: 'Provide at least one question or a Google Form link.' });
        }
        try {
          formattedQuestions = normalizeQuestions(questions);
        } catch (questionError) {
          return res.status(400).json({ error: questionError.message });
        }
      }

      const derivedTotalMarks = formattedQuestions.reduce(
        (sum, question) => sum + (question.marks || 1),
        0
      );

      const payload = {
        title: title.trim(),
        description: description?.trim() || null,
        instructions: instructions?.trim() || null,
        department: department?.trim() || null,
        duration_minutes: Number(durationMinutes) || null,
        start_at: startAt || null,
        end_at: endAt || null,
        questions: formattedQuestions,
        total_marks: derivedTotalMarks,
        form_link: formLink?.toString().trim() || null,
        result_link: resultLink?.toString().trim() || null,
        allow_internal_attempt: !hasExternalForm,
        created_by: req.user.id,
      };

      const { data: test, error } = await supabaseAdmin
        .from('tests')
        .insert([payload])
        .select()
        .single();

      if (error) {
        console.error('Test creation error:', error);
        return res.status(500).json({ error: 'Failed to create test' });
      }

      res.status(201).json({
        success: true,
        message: 'Test created successfully',
        test,
      });
    } catch (error) {
      console.error('Create test error:', error);
      res.status(500).json({ error: 'Failed to create test' });
    }
  }
);

router.get(
  '/:id/attempts',
  authenticateToken,
  requireRole(['faculty']),
  async (req, res) => {
    try {
      const testId = Number(req.params.id);
      if (Number.isNaN(testId)) {
        return res.status(400).json({ error: 'Invalid test id' });
      }

      const { data: test, error: testError } = await supabaseAdmin
        .from('tests')
        .select('id, title, total_marks, created_by')
        .eq('id', testId)
        .maybeSingle();

      if (testError || !test) {
        return res.status(404).json({ error: 'Test not found' });
      }

      if (test.created_by !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { data: attempts, error } = await supabaseAdmin
        .from('test_attempts')
        .select('*')
        .eq('test_id', testId)
        .order('submitted_at', { ascending: false });

      if (error) {
        console.error('Attempt fetch error:', error);
        return res.status(500).json({ error: 'Failed to fetch attempts' });
      }

      res.json({
        success: true,
        test,
        attempts: attempts || [],
      });
    } catch (error) {
      console.error('Attempts fetch error:', error);
      res.status(500).json({ error: 'Failed to fetch attempts' });
    }
  }
);

router.post(
  '/:id/attempt',
  authenticateToken,
  requireRole(['student']),
  [body('answers').isArray().withMessage('Answers array is required')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const testId = Number(req.params.id);
      if (Number.isNaN(testId)) {
        return res.status(400).json({ error: 'Invalid test id' });
      }

      const { data: test, error: testError } = await supabaseAdmin
        .from('tests')
        .select('*')
        .eq('id', testId)
        .maybeSingle();

      if (testError || !test) {
        return res.status(404).json({ error: 'Test not found' });
      }

      if (test.form_link || test.allow_internal_attempt === false) {
        return res.status(400).json({ error: 'This assessment is completed through an external form link.' });
      }

      const now = new Date();
      if (test.start_at && now < new Date(test.start_at)) {
        return res.status(400).json({ error: 'Test is not open yet' });
      }
      if (test.end_at && now > new Date(test.end_at)) {
        return res.status(400).json({ error: 'Test is closed' });
      }

      const studentId = req.user.id;

      const { data: existingAttempt } = await supabaseAdmin
        .from('test_attempts')
        .select('id')
        .eq('test_id', testId)
        .eq('student_id', studentId)
        .maybeSingle();

      if (existingAttempt) {
        return res.status(400).json({ error: 'You have already submitted this test' });
      }

      if (!Array.isArray(test.questions) || test.questions.length === 0) {
        return res.status(400).json({ error: 'Test does not have any questions' });
      }

      const answers = req.body.answers || [];
      if (answers.length !== test.questions.length) {
        return res
          .status(400)
          .json({ error: 'Answer count does not match number of questions' });
      }

      const normalizedAnswers = answers.map((answer) =>
        Number.isInteger(answer) ? answer : -1
      );

      const totalMarks = test.questions.reduce(
        (sum, question) => sum + (question.marks || 1),
        0
      );

      let score = 0;
      const correctAnswers = [];

      test.questions.forEach((question, index) => {
        const correctIndex = Number(question.correctIndex ?? 0);
        correctAnswers.push(correctIndex);
        if (normalizedAnswers[index] === correctIndex) {
          score += question.marks || 1;
        }
      });

      const percentage =
        totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;

      const { data: attempt, error } = await supabaseAdmin
        .from('test_attempts')
        .insert([
          {
            test_id: testId,
            student_id: studentId,
            student_name: req.user.name || null,
            answers: normalizedAnswers,
            score,
            total_marks: totalMarks,
            percentage,
          },
        ])
        .select()
        .single();

      if (error) {
        console.error('Attempt save error:', error);
        return res.status(500).json({ error: 'Failed to save attempt' });
      }

      res.status(201).json({
        success: true,
        message: 'Test submitted successfully',
        result: {
          ...attempt,
          correct_answers: correctAnswers,
        },
      });
    } catch (error) {
      console.error('Attempt submission error:', error);
      res.status(500).json({ error: 'Failed to submit test' });
    }
  }
);

export default router;


