-- Sample public circulars & aggregate results seed for PostgreSQL
-- Create staff accounts through the Admin API or password hashing CLI; do not store plaintext passwords here.

INSERT INTO circulars (title, title_kn, body, body_kn, published_at, status)
VALUES
  (
    'School Reopening & Morning Assembly Schedule',
    'ಶಾಲಾ ಪುನರಾರಂಭ ಮತ್ತು ಬೆಳಗಿನ ಪ್ರಾರ್ಥನಾ ವೇಳಾಪಟ್ಟಿ',
    'Classes run Monday to Friday from 9:00 AM to 4:00 PM and Saturday from 9:00 AM to 12:30 PM.',
    'ತರಗತಿಗಳು ಸೋಮವಾರದಿಂದ ಶುಕ್ರವಾರ ಬೆಳಿಗ್ಗೆ 9:00 ರಿಂದ ಸಂಜೆ 4:00 ರವರೆಗೆ ಮತ್ತು ಶನಿವಾರ ಬೆಳಿಗ್ಗೆ 9:00 ರಿಂದ ಮಧ್ಯಾಹ್ನ 12:30 ರವರೆಗೆ ನಡೆಯುತ್ತವೆ.',
    NOW() - INTERVAL '3 days',
    'PUBLISHED'
  ),
  (
    'Term Examination Timetable Notice',
    'ಅರ್ಧವಾರ್ಷಿಕ ಪರೀಕ್ಷಾ ವೇಳಾಪಟ್ಟಿ ಸೂಚನೆ',
    'Parents are requested to review the upcoming class assessment dates with class teachers.',
    'ಮುಂಬರುವ ತರಗತಿ ಮೌಲ್ಯಮಾಪನ ದಿನಾಂಕಗಳನ್ನು ತರಗತಿ ಶಿಕ್ಷಕರೊಂದಿಗೆ ಪರಿಶೀಲಿಸಲು ಪೋಷಕರಲ್ಲಿ ವಿನಂತಿ.',
    NOW() - INTERVAL '1 day',
    'PUBLISHED'
  )
ON CONFLICT DO NOTHING;

INSERT INTO public_results_summary (academic_year, class_name, appeared, passed, pass_percentage, achievements, achievements_kn, published)
VALUES
  ('2025-26', 'Class V', 42, 42, 100.00, '100% pass rate with active participation in Pratibha Karanji.', 'ಪ್ರತಿಭಾ ಕಾರಂಜಿಯಲ್ಲಿ ಸಕ್ರಿಯ ಭಾಗವಹಿಸುವಿಕೆಯೊಂದಿಗೆ ಶೇ. 100 ಉತ್ತೀರ್ಣತೆ.', TRUE),
  ('2025-26', 'Class VI', 45, 45, 100.00, '100% pass rate and cluster-level sports honours.', 'ಶೇ. 100 ಉತ್ತೀರ್ಣತೆ ಹಾಗೂ ಕ್ಲಸ್ಟರ್ ಮಟ್ಟದ ಕ್ರೀಡಾ ಗೌರವಗಳು.', TRUE),
  ('2025-26', 'Class VII', 48, 48, 100.00, '100% pass rate with distinction awards at school annual day.', 'ವಾರ್ಷಿಕೋತ್ಸವದ ಪ್ರಶಸ್ತಿಗಳೊಂದಿಗೆ ಶೇ. 100 ಉತ್ತೀರ್ಣತೆ.', TRUE)
ON CONFLICT (academic_year, class_name) DO NOTHING;
