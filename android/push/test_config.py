import unittest
from copy import deepcopy
from check_config import validate, validate_pair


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

    def pair(self, sender='1059617806544'):
        self.cfg['project_info'] = {'project_id': 'hebreo-alef', 'project_number': sender}
        original = self.client['client_info']
        original['mobilesdk_app_id'] = f'1:{sender}:android:abcd'
        pilot = deepcopy(self.cfg)
        info = pilot['client'][0]['client_info']
        info['android_client_info']['package_name'] = 'app.alef.study.pilot'
        info['mobilesdk_app_id'] = f'1:{sender}:android:5678'
        return pilot

    def test_multiclient_download(self):
        pilot = self.pair()
        pilot['client'].append(deepcopy(self.client))
        validate_pair(self.cfg, pilot, 'hebreo-alef')

    def test_old_download_in_pilot_secret(self):
        self.pair()
        self.assertRaises(ValueError, validate_pair, self.cfg, self.cfg, 'hebreo-alef')

    def test_reused_app_id(self):
        pilot = self.pair()
        pilot['client'][0]['client_info']['mobilesdk_app_id'] = self.client['client_info']['mobilesdk_app_id']
        self.assertRaises(ValueError, validate_pair, self.cfg, pilot, 'hebreo-alef')

    def test_other_sender(self):
        pilot = self.pair('123456')
        self.assertRaises(ValueError, validate_pair, self.cfg, pilot, 'hebreo-alef')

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
