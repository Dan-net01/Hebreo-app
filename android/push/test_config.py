import unittest
from check_config import validate


class AndroidConfigTest(unittest.TestCase):
    def setUp(self):
        self.cfg = {
            'project_info': {'project_id': 'alef-test', 'project_number': '123456'},
            'client': [{
                'client_info': {
                    'android_client_info': {'package_name': 'app.alef.study'},
                    'mobilesdk_app_id': '1:123456:android:abcd',
                },
                'api_key': [{'current_key': 'fixture'}],
            }],
        }
        self.client = self.cfg['client'][0]

    def test_pilot_requires_separate_registration(self):
        self.assertRaises(ValueError, validate, self.cfg, 'alef-test', False, True)
        self.client['client_info']['android_client_info']['package_name'] = 'app.alef.study.pilot'
        validate(self.cfg, 'alef-test', False, True)
        self.reject()

    def test_debug(self):
        validate(self.cfg, 'alef-test', False)

    def test_release(self):
        self.cfg['project_info']['project_id'] = 'alef-fixture'
        validate(self.cfg, 'alef-fixture', True)

    def test_fake_release(self):
        self.assertRaises(ValueError, validate, self.cfg, 'alef-test', True)

    def test_wrong_project(self):
        self.assertRaises(ValueError, validate, self.cfg, 'other', False)

    def test_wrong_package(self):
        self.client['client_info']['android_client_info']['package_name'] = 'other'
        self.reject()

    def test_duplicate(self):
        self.cfg['client'].append(self.client)
        self.reject()

    def test_wrong_sender(self):
        self.cfg['project_info']['project_number'] = '987654'
        self.reject()

    def test_empty_key(self):
        self.client['api_key'][0]['current_key'] = ' '
        self.reject()

    def test_private_key(self):
        self.cfg['private_key'] = 'fixture'
        self.reject()

    def reject(self):
        self.assertRaises(ValueError, validate, self.cfg, 'alef-test', False)


if __name__ == '__main__':
    unittest.main()
