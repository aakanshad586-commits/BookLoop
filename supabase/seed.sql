-- BookLoop – Optional Sample Campus Seed Data for Supabase PostgreSQL
-- NOTE: Run schema.sql and rls.sql first in the Supabase SQL Editor.

DO $$
DECLARE
  v_priya uuid := '11111111-1111-4111-8111-111111111101';
  v_arjun uuid := '11111111-1111-4111-8111-111111111102';
  v_rohan uuid := '11111111-1111-4111-8111-111111111103';
  v_sneha uuid := '11111111-1111-4111-8111-111111111104';
  v_admin uuid := '11111111-1111-4111-8111-111111111105';

  r_dsa uuid := '22222222-2222-4222-8222-222222222201';
  r_java uuid := '22222222-2222-4222-8222-222222222202';
  r_math uuid := '22222222-2222-4222-8222-222222222203';
  r_calc uuid := '22222222-2222-4222-8222-222222222204';
  r_de uuid := '22222222-2222-4222-8222-222222222205';
  r_cn uuid := '22222222-2222-4222-8222-222222222206';
  r_kit uuid := '22222222-2222-4222-8222-222222222207';
  r_arduino uuid := '22222222-2222-4222-8222-222222222208';
  r_draw uuid := '22222222-2222-4222-8222-222222222209';
  r_os uuid := '22222222-2222-4222-8222-222222222210';
  r_dbms uuid := '22222222-2222-4222-8222-222222222211';
  r_lab uuid := '22222222-2222-4222-8222-222222222212';
  r_python uuid := '22222222-2222-4222-8222-222222222213';
  r_micro uuid := '22222222-2222-4222-8222-222222222214';
  r_gfx_board uuid := '22222222-2222-4222-8222-222222222215';
  r_draft_scale uuid := '22222222-2222-4222-8222-222222222216';
  r_chem_apron uuid := '22222222-2222-4222-8222-222222222217';
  r_chem_combo uuid := '22222222-2222-4222-8222-222222222218';
  r_esp32 uuid := '22222222-2222-4222-8222-222222222219';
  r_rpi uuid := '22222222-2222-4222-8222-222222222220';
  r_robotics uuid := '22222222-2222-4222-8222-222222222221';
  r_solar uuid := '22222222-2222-4222-8222-222222222222';

  req_completed_1 uuid := '33333333-3333-4333-8333-333333333301';
  req_completed_2 uuid := '33333333-3333-4333-8333-333333333302';
  req_pending_1 uuid := '33333333-3333-4333-8333-333333333303';
  req_active_1 uuid := '33333333-3333-4333-8333-333333333304';

  tx_1 uuid := '44444444-4444-4444-8444-444444444401';
  tx_2 uuid := '44444444-4444-4444-8444-444444444402';
  tx_3 uuid := '44444444-4444-4444-8444-444444444403';
BEGIN
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, role, aud
  )
  VALUES
    (v_priya, '00000000-0000-0000-0000-000000000000', 'priya@bookloop.edu', crypt('BookLoop123!', gen_salt('bf')), now(), '', '', '', '', '{"provider":"email","providers":["email"]}', '{"name":"Priya Sharma","college":"National Institute of Engineering","branch":"Computer Science","semester":4}', now(), now(), 'authenticated', 'authenticated'),
    (v_arjun, '00000000-0000-0000-0000-000000000000', 'arjun@bookloop.edu', crypt('BookLoop123!', gen_salt('bf')), now(), '', '', '', '', '{"provider":"email","providers":["email"]}', '{"name":"Arjun Mehta","college":"National Institute of Engineering","branch":"Electronics & Communication","semester":6}', now(), now(), 'authenticated', 'authenticated'),
    (v_rohan, '00000000-0000-0000-0000-000000000000', 'rohan@bookloop.edu', crypt('BookLoop123!', gen_salt('bf')), now(), '', '', '', '', '{"provider":"email","providers":["email"]}', '{"name":"Rohan Kulkarni","college":"National Institute of Engineering","branch":"Mechanical Engineering","semester":3}', now(), now(), 'authenticated', 'authenticated'),
    (v_sneha, '00000000-0000-0000-0000-000000000000', 'sneha@bookloop.edu', crypt('BookLoop123!', gen_salt('bf')), now(), '', '', '', '', '{"provider":"email","providers":["email"]}', '{"name":"Sneha Nair","college":"National Institute of Engineering","branch":"Computer Science","semester":6}', now(), now(), 'authenticated', 'authenticated'),
    (v_admin, '00000000-0000-0000-0000-000000000000', 'admin@bookloop.edu', crypt('BookLoop123!', gen_salt('bf')), now(), '', '', '', '', '{"provider":"email","providers":["email"]}', '{"name":"Dr. Kavita Rao","college":"National Institute of Engineering","branch":"Administration","semester":8}', now(), now(), 'authenticated', 'authenticated')
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.profiles SET trust_score = 65, bio = '4th sem CS student sharing textbooks and coding notes.' WHERE id = v_priya;
  UPDATE public.profiles SET trust_score = 75, bio = '6th sem ECE student lending Arduino kits, calculators, and lab gear.' WHERE id = v_arjun;
  UPDATE public.profiles SET trust_score = 55, bio = 'Mechanical engineering student sharing drawing instruments and math notes.' WHERE id = v_rohan;
  UPDATE public.profiles SET trust_score = 70, bio = 'Senior CS mentor donating and lending core CS textbooks.' WHERE id = v_sneha;
  UPDATE public.profiles SET role = 'admin', trust_score = 100, bio = 'Campus Resource Coordinator & Platform Administrator.' WHERE id = v_admin;

  INSERT INTO public.resources (id, owner_id, title, description, category, subject, branch, semester, condition, sharing_type, rental_price, availability, image_url)
  VALUES
    (r_dsa, v_arjun, 'Data Structures & Algorithms (Cormen CLRS)', 'Comprehensive algorithms textbook with clean margin tabs. Ideal for 3rd and 4th semester CS/IT coursework and interview prep.', 'Textbooks', 'Data Structures', 'Computer Science', 4, 'Like New', 'Free lending', 0, 'Available', '/images/resources/textbook-dsa.svg'),
    (r_java, v_sneha, 'Core Java Programming Volume I (Horstmann)', 'Well-maintained Java textbook covering OOP, generics, streams, and concurrency.', 'Textbooks', 'Java Programming', 'Computer Science', 4, 'Good', 'Free lending', 0, 'Available', '/images/resources/textbook-java.svg'),
    (r_math, v_rohan, 'Engineering Mathematics III Complete Handwritten Notes', 'Bound notebook covering Laplace transforms, Fourier series, and partial differential equations with solved PYQs.', 'Notes and study materials', 'Engineering Mathematics', 'Mechanical Engineering', 3, 'Good', 'Donation', 0, 'Available', '/images/resources/notes-math.svg'),
    (r_calc, v_arjun, 'Casio fx-991EX ClassWiz Scientific Calculator', 'Original solar + battery scientific calculator with 552 functions, matrix/vector solver, and protective slide case.', 'Calculators', 'Engineering Mathematics', 'Electronics & Communication', 3, 'Like New', 'Paid rental', 50, 'Available', '/images/resources/calculator.svg'),
    (r_de, v_arjun, 'Digital Electronics & Logic Design Exam Notes', 'Concise chapter-wise notes covering Karnaugh maps, flip-flops, counters, and Verilog examples.', 'Notes and study materials', 'Digital Electronics', 'Electronics & Communication', 4, 'Like New', 'Free lending', 0, 'Available', '/images/resources/notes-de.svg'),
    (r_cn, v_sneha, 'Computer Networking: A Top-Down Approach (Kurose & Ross)', 'Clean 8th edition textbook with zero torn pages. Great for networking labs and protocol analysis.', 'Textbooks', 'Computer Networks', 'Computer Science', 5, 'Good', 'Paid rental', 80, 'Available', '/images/resources/textbook-cn.svg'),
    (r_kit, v_arjun, 'Basic Electronics Breadboard & Component Kit', 'Includes 830-point breadboard, resistor pack, LEDs, 555 timers, op-amps, and jumper wires in organizer box.', 'Lab equipment', 'Analog Electronics', 'Electronics & Communication', 3, 'Good', 'Free lending', 0, 'Available', '/images/resources/electronics-kit.svg'),
    (r_arduino, v_arjun, 'Arduino Uno R3 IoT Starter Kit + Ultrasonic Sensor', 'Complete Arduino Uno board, USB cable, DHT11, ultrasonic sensor, servo motor, and relay module for mini-projects.', 'Project components', 'Embedded Systems', 'Electronics & Communication', 6, 'Like New', 'Paid rental', 120, 'Borrowed', '/images/resources/arduino-kit.svg'),
    (r_draw, v_rohan, 'Engineering Drawing Mini-Drafter & Instrument Box', 'Precision metal compass set, French curves, T-square, and mini-drafter with carrying tube.', 'Engineering instruments', 'Engineering Graphics', 'Mechanical Engineering', 2, 'Good', 'Free lending', 0, 'Available', '/images/resources/drawing-kit.svg'),
    (r_os, v_sneha, 'Operating Systems Concepts & Deadlock Study Guide', 'Printed + annotated summary of process scheduling, memory paging, semaphores, and file systems.', 'Notes and study materials', 'Operating Systems', 'Computer Science', 4, 'Like New', 'Free lending', 0, 'Available', '/images/resources/notes-os.svg'),
    (r_dbms, v_priya, 'Database System Concepts (Silberschatz) Textbook', 'Covers ER modeling, normalization, SQL tuning, and ACID transactions. Helpful for DBMS lab.', 'Textbooks', 'Database Management Systems', 'Computer Science', 4, 'Good', 'Free lending', 0, 'Available', '/images/resources/dbms-book.svg'),
    (r_lab, v_rohan, 'Chemistry & Workshop Safety Lab Coat + Goggles (Size M)', 'Freshly laundered cotton lab coat with ANSI-rated safety goggles for first and second year labs.', 'Lab equipment', 'Engineering Chemistry', 'Mechanical Engineering', 2, 'Like New', 'Donation', 0, 'Available', '/images/resources/lab-coat.svg'),
    (r_python, v_sneha, 'Python Crash Course & Data Science Reference', 'Hands-on guide for NumPy, Pandas, and clean Python scripting for semester projects.', 'Textbooks', 'Python Programming', 'Computer Science', 3, 'Like New', 'Free lending', 0, 'Available', '/images/resources/python-book.svg'),
    (r_micro, v_priya, '8051 Microcontroller & Assembly Lab Manual', 'Includes pin diagrams, instruction set cheat sheet, and interfacing programs.', 'Other academic resources', 'Microcontrollers', 'Computer Science', 4, 'Fair', 'Free lending', 0, 'Available', '/images/resources/micro-manual.svg'),
    (r_gfx_board, v_rohan, 'Engineering Graphics Kit (Drawing Board, T-Square & Set Squares)', 'Complete first-year engineering graphics kit including A2 drawing board, acrylic T-square, 45/60 set squares, protractor, and board clips.', 'Engineering instruments', 'Engineering Graphics', 'Mechanical Engineering', 1, 'Like New', 'Free lending', 0, 'Available', '/images/resources/graphics-board.svg'),
    (r_draft_scale, v_rohan, 'Isometric Graphics Roller Scale & French Curve Template Set', '30cm transparent roller scale with circle/ellipse master templates and French curves for orthographic projection sheets.', 'Engineering instruments', 'Engineering Graphics', 'Civil Engineering', 2, 'Good', 'Paid rental', 40, 'Available', '/images/resources/drafting-scale.svg'),
    (r_chem_apron, v_priya, 'Heavy-Duty White Cotton Chemistry Lab Apron (Full Sleeve, Size L)', 'Clean, freshly pressed 100% cotton chemistry lab apron with two deep pockets and snap buttons. Ideal for titration and organic chemistry labs.', 'Lab equipment', 'Engineering Chemistry', 'Computer Science', 1, 'Like New', 'Donation', 0, 'Available', '/images/resources/chem-apron.svg'),
    (r_chem_combo, v_sneha, 'Chemistry Lab Apron (Size M) + Splash Goggles Combo', 'Sanitized cotton chemistry lab coat paired with anti-fog chemical splash goggles and lab manual pouch.', 'Lab equipment', 'Engineering Chemistry', 'Civil Engineering', 2, 'Like New', 'Free lending', 0, 'Available', '/images/resources/chem-combo.svg'),
    (r_esp32, v_arjun, 'ESP32 Wi-Fi + Bluetooth IoT Mini-Project Materials Kit', 'Includes ESP32 DevKit v1, 0.96" I2C OLED display, 2-channel relay module, DHT22 sensor, breadboard, and 40 male-female jumper wires.', 'Project components', 'IoT Mini Project', 'Computer Science', 5, 'Like New', 'Paid rental', 100, 'Available', '/images/resources/esp32-kit.svg'),
    (r_rpi, v_sneha, 'Raspberry Pi 4 (4GB) + Camera Module Mini-Project Kit', 'Complete edge-AI mini-project bundle with Raspberry Pi 4B, official USB-C power adapter, heatsink case, Pi Camera, and 32GB SD card.', 'Project components', 'Computer Vision Mini Project', 'Artificial Intelligence & Data Science', 6, 'Like New', 'Paid rental', 150, 'Available', '/images/resources/rpi-kit.svg'),
    (r_robotics, v_arjun, '2WD Robotics Chassis, BO Motors & L298N Driver Mini-Project Pack', 'Tested robotics mini-project materials: acrylic 2WD chassis, dual DC gear motors, L298N H-bridge motor driver, IR sensors, and battery holder.', 'Project components', 'Robotics & Automation', 'Electronics & Communication', 4, 'Good', 'Free lending', 0, 'Available', '/images/resources/robotics-kit.svg'),
    (r_solar, v_rohan, 'Solar Panel + Li-Ion BMS & Buck Converter Mini-Project Materials', '6V 3W solar panel, TP4056 charger, LM2596 buck converter, 2S BMS board, and digital voltmeter for renewable energy mini-projects.', 'Project components', 'Renewable Energy Systems', 'Electrical Engineering', 5, 'Like New', 'Free lending', 0, 'Available', '/images/resources/solar-kit.svg')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.borrow_requests (id, resource_id, borrower_id, owner_id, status, message, requested_due_date, approved_at, return_requested_at, returned_at)
  VALUES
    (req_completed_1, r_dbms, v_sneha, v_priya, 'Returned', 'Need DBMS textbook for normalization quiz.', current_date - 14, now() - interval '20 days', now() - interval '15 days', now() - interval '14 days'),
    (req_completed_2, r_calc, v_priya, v_arjun, 'Returned', 'Borrowing calculator for mid-semester exam.', current_date - 7, now() - interval '12 days', now() - interval '8 days', now() - interval '7 days'),
    (req_active_1, r_arduino, v_priya, v_arjun, 'Active', 'Using Arduino kit for smart campus IoT prototype.', current_date + 10, now() - interval '2 days', null, null),
    (req_pending_1, r_java, v_priya, v_sneha, 'Pending', 'Preparing for OOP lab practical next week.', current_date + 14, null, null, null)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.transactions (id, request_id, resource_id, borrower_id, owner_id, sharing_type, rental_price, status, due_date, started_at, completed_at, on_time_return)
  VALUES
    (tx_1, req_completed_1, r_dbms, v_sneha, v_priya, 'Free lending', 0, 'Completed', current_date - 13, now() - interval '20 days', now() - interval '14 days', true),
    (tx_2, req_completed_2, r_calc, v_priya, v_arjun, 'Paid rental', 50, 'Completed', current_date - 6, now() - interval '12 days', now() - interval '7 days', true),
    (tx_3, req_active_1, r_arduino, v_priya, v_arjun, 'Paid rental', 120, 'Active', current_date + 10, now() - interval '2 days', null, null)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.trust_logs (user_id, transaction_id, reason_code, points, description)
  VALUES
    (v_priya, tx_1, 'COMPLETED_LENDING', 10, 'Completed lending transaction for "Database System Concepts (Silberschatz) Textbook"'),
    (v_sneha, tx_1, 'ON_TIME_RETURN', 5, 'Confirmed on-time return for "Database System Concepts (Silberschatz) Textbook"'),
    (v_arjun, tx_2, 'COMPLETED_LENDING', 10, 'Completed lending transaction for "Casio fx-991EX ClassWiz Scientific Calculator"'),
    (v_priya, tx_2, 'ON_TIME_RETURN', 5, 'Confirmed on-time return for "Casio fx-991EX ClassWiz Scientific Calculator"')
  ON CONFLICT (user_id, transaction_id, reason_code) DO NOTHING;

  INSERT INTO public.notifications (user_id, title, message, type, related_request_id, is_read)
  VALUES
    (v_sneha, 'New Borrow Request', 'Priya Sharma requested to borrow "Core Java Programming Volume I (Horstmann)".', 'request', req_pending_1, false),
    (v_priya, 'Borrow Request Approved', 'Your request for "Arduino Uno R3 IoT Starter Kit + Ultrasonic Sensor" is now Active.', 'approval', req_active_1, false);
END $$;
